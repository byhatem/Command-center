import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createSession,
  getClientIp,
  hashToken,
  isTrustedDevice,
  logAudit,
  setTrustedDeviceCookie,
  verifyPassword,
  verifyTotpCode,
} from "@/lib/security";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  totpCode: z.string().optional(),
  trustDevice: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const ip = await getClientIp();
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Trop de tentatives. Réessayez dans une minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Identifiants invalides." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json({ error: "Email ou mot de passe incorrect." }, { status: 401 });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Compte temporairement verrouillé (sécurité anti brute-force). Réessayez plus tard." },
        { status: 423 }
      );
    }

    const valid = verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      const fails = user.failedAttempts + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: fails,
          lockedUntil: fails >= 5 ? new Date(Date.now() + 15 * 60_000) : null,
        },
      });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        details: { fails },
      });
      return NextResponse.json({ error: "Email ou mot de passe incorrect." }, { status: 401 });
    }

    // 2FA TOTP verification if enabled (skipped if device is trusted for 30 days)
    let usedTrustedDevice = false;
    if (user.totpEnabled && user.totpSecretEnc) {
      usedTrustedDevice = await isTrustedDevice(user.id, user.totpSecretEnc);
      if (!usedTrustedDevice) {
        const code = (parsed.data.totpCode || "").trim();
        if (!code) {
          return NextResponse.json({ requireTotp: true }, { status: 200 });
        }

        let totpOk = verifyTotpCode(code, user.totpSecretEnc);
        if (!totpOk && user.backupCodesHash) {
          const hashedList: string[] = JSON.parse(user.backupCodesHash);
          const h = hashToken(code.toUpperCase());
          const idx = hashedList.indexOf(h);
          if (idx >= 0) {
            totpOk = true;
            hashedList.splice(idx, 1);
            await prisma.user.update({
              where: { id: user.id },
              data: { backupCodesHash: JSON.stringify(hashedList) },
            });
          }
        }

        if (!totpOk) {
          await logAudit({
            userId: user.id,
            userEmail: user.email,
            action: "LOGIN_2FA_FAILED",
            entityType: "User",
            entityId: user.id,
          });
          return NextResponse.json({ error: "Code 2FA invalide.", requireTotp: true }, { status: 401 });
        }

        if (parsed.data.trustDevice) {
          await setTrustedDeviceCookie(user.id, user.totpSecretEnc);
        }
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    await createSession(user.id);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      details: { totpUsed: user.totpEnabled && !usedTrustedDevice, trustedDevice: usedTrustedDevice },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        totpEnabled: user.totpEnabled,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Erreur serveur d'authentification." }, { status: 500 });
  }
}
