import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const contactSchema = z.object({
  nomComplet: z.string().min(2),
  role: z.string().default("Direction"),
  telephone: z.string().default(""),
  email: z.string().default(""),
  decideur: z.boolean().default(true),
  notes: z.string().default(""),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Contact invalide" }, { status: 400 });

    const created = await prisma.contact.create({
      data: { schoolId: id, ...parsed.data },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CONTACT_ADDED",
      entityType: "School",
      entityId: id,
      details: { nomComplet: created.nomComplet, role: created.role },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur ajout contact" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireUser(["COMMERCIAL"]);
    const { searchParams } = new URL(req.url);
    const contactId = searchParams.get("contactId");
    if (!contactId) return NextResponse.json({ error: "contactId requis" }, { status: 400 });
    await prisma.contact.delete({ where: { id: contactId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression contact" }, { status: 500 });
  }
}
