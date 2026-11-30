import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, logAudit, requireUser, verifyPassword } from "@/lib/security";

const schema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(10, "Le nouveau mot de passe doit contenir au moins 10 caractères."),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Mot de passe invalide." },
        { status: 400 }
      );
    }
    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "Mot de passe actuel incorrect." }, { status: 403 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(parsed.data.newPassword) },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}
