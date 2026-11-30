import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const docSchema = z.object({
  titre: z.string().min(2),
  categorie: z.enum(["CONVENTION", "BON_COMMANDE", "ATTESTATION_TVA", "RIB", "AUTRE"]).default("CONVENTION"),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  dataUrl: z.string().startsWith("data:").max(3_000_000),
  sizeBytes: z.number().int().min(1).max(2_200_000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "FINANCE_COMPTA", "PROJET_TECH"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = docSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Fichier invalide ou trop volumineux (max 2 Mo)" }, { status: 400 });
    }
    const created = await prisma.schoolDocument.create({
      data: { schoolId: id, ...parsed.data },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SCHOOL_DOCUMENT_UPLOADED",
      entityType: "SchoolDocument",
      entityId: created.id,
      details: { schoolId: id, titre: created.titre, categorie: created.categorie },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur upload document" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "FINANCE_COMPTA"]);
    const { searchParams } = new URL(req.url);
    const docId = searchParams.get("docId");
    if (!docId) return NextResponse.json({ error: "docId requis" }, { status: 400 });
    await prisma.schoolDocument.delete({ where: { id: docId } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SCHOOL_DOCUMENT_DELETED",
      entityType: "SchoolDocument",
      entityId: docId,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression document" }, { status: 500 });
  }
}
