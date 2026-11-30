import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticator } from "otplib";
import { prisma } from "@/lib/prisma";
import {
  encryptSecret,
  generateBackupCodes,
  generateTotpSetup,
  logAudit,
  requireUser,
  verifyPassword,
} from "@/lib/security";

export async function GET() {
  try {
    const user = await requireUser();
    const setup = await generateTotpSetup(user.email);
    return NextResponse.json({
      totpEnabled: user.totpEnabled,
      secret: setup.secret,
      qrDataUrl: setup.qrDataUrl,
    });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

const enableSchema = z.object({
  secret: z.string().min(10),
  code: z.string().min(6).max(8),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = enableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Paramètres 2FA invalides." }, { status: 400 });
    }
    const ok = authenticator.check(parsed.data.code.replace(/\s+/g, ""), parsed.data.secret);
    if (!ok) {
      return NextResponse.json({ error: "Code TOTP incorrect. Vérifiez l'heure de votre téléphone." }, { status: 400 });
    }

    const { plain, hashedJson } = generateBackupCodes();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpEnabled: true,
        totpSecretEnc: encryptSecret(parsed.data.secret),
        backupCodesHash: hashedJson,
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "2FA_ENABLED",
      entityType: "User",
      entityId: user.id,
    });
    return NextResponse.json({ ok: true, backupCodes: plain });
  } catch {
    return NextResponse.json({ error: "Erreur activation 2FA" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    if (!body?.password || !verifyPassword(String(body.password), user.passwordHash)) {
      return NextResponse.json({ error: "Mot de passe requis pour désactiver la 2FA." }, { status: 403 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: false, totpSecretEnc: null, backupCodesHash: null },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "2FA_DISABLED",
      entityType: "User",
      entityId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}
