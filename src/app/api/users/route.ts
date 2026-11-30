import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, logAudit, requireUser } from "@/lib/security";

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  role: z.enum(["SUPER_ADMIN", "COMMERCIAL", "PROJET_TECH", "PEDAGOGIE", "FINANCE_COMPTA"]),
  password: z.string().min(10),
});

export async function GET() {
  try {
    await requireUser(["SUPER_ADMIN"]);
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        totpEnabled: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ items: users });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return NextResponse.json({ error: "Accès réservé au Super Admin" }, { status: msg === "UNAUTHORIZED" ? 401 : 403 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireUser(["SUPER_ADMIN"]);
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données collaborateur invalides (mot de passe min. 10 caractères)." }, { status: 400 });
    }
    const email = parsed.data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
    }
    const created = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name,
        role: parsed.data.role,
        passwordHash: hashPassword(parsed.data.password),
      },
      select: { id: true, email: true, name: true, role: true, totpEnabled: true, createdAt: true },
    });
    await logAudit({
      userId: admin.id,
      userEmail: admin.email,
      action: "USER_CREATED",
      entityType: "User",
      entityId: created.id,
      details: { email: created.email, role: created.role },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création collaborateur" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const admin = await requireUser(["SUPER_ADMIN"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id || id === admin.id) {
      return NextResponse.json({ error: "Impossible de supprimer votre propre compte." }, { status: 400 });
    }
    await prisma.user.delete({ where: { id } });
    await logAudit({
      userId: admin.id,
      userEmail: admin.email,
      action: "USER_DELETED",
      entityType: "User",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression utilisateur" }, { status: 500 });
  }
}
