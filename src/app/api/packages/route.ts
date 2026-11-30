import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const pkgSchema = z.object({
  code: z.string().min(2).max(30),
  nom: z.string().min(2),
  categorie: z.enum(["PACK_PILOTE", "LICENCE_B2B", "B2B2C_0DT", "SERVICE_ONBOARDING", "OPTION"]).default("LICENCE_B2B"),
  description: z.string().default(""),
  unite: z.string().default("Forfait / an"),
  prixUnitaireMillimes: z.number().int().min(0),
  tauxTva: z.number().min(0).max(30).default(19),
  vagueCible: z.string().default("V1"),
  actif: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireUser();
    const items = await prisma.catalogPackage.findMany({
      orderBy: [{ actif: "desc" }, { categorie: "asc" }, { code: "asc" }],
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "FINANCE_COMPTA"]);
    const body = await req.json();
    const parsed = pkgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Package commercial invalide" }, { status: 400 });
    }
    const code = parsed.data.code.trim().toUpperCase();
    const exists = await prisma.catalogPackage.findUnique({ where: { code } });
    if (exists) {
      return NextResponse.json({ error: `Le code ${code} existe déjà.` }, { status: 409 });
    }
    const created = await prisma.catalogPackage.create({
      data: { ...parsed.data, code },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PACKAGE_CREATED",
      entityType: "CatalogPackage",
      entityId: created.id,
      details: { code: created.code, nom: created.nom },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création package" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "FINANCE_COMPTA"]);
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const updated = await prisma.catalogPackage.update({
      where: { id: String(body.id) },
      data: {
        nom: body.nom,
        categorie: body.categorie,
        description: body.description,
        unite: body.unite,
        prixUnitaireMillimes:
          body.prixUnitaireMillimes !== undefined ? Number(body.prixUnitaireMillimes) : undefined,
        tauxTva: body.tauxTva !== undefined ? Number(body.tauxTva) : undefined,
        vagueCible: body.vagueCible,
        actif: body.actif,
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PACKAGE_UPDATED",
      entityType: "CatalogPackage",
      entityId: updated.id,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour package" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "FINANCE_COMPTA"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    await prisma.catalogPackage.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PACKAGE_DELETED",
      entityType: "CatalogPackage",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression package" }, { status: 500 });
  }
}
