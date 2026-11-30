import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const cmsSchema = z.object({
  id: z.string().optional(),
  categorie: z.enum(["SCRIPT_APPEL", "TEMPLATE_EMAIL", "OFFRE", "BATTLECARD"]),
  titre: z.string().min(2),
  cibleTag: z.string().default("Général"),
  contenu: z.string().default(""),
  prix: z.string().default(""),
  forces: z.string().default(""),
  faiblesses: z.string().default(""),
});

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const cat = searchParams.get("categorie") || "";
    const items = await prisma.cmsAsset.findMany({
      where: cat ? { categorie: cat } : {},
      orderBy: [{ categorie: "asc" }, { titre: "asc" }],
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PEDAGOGIE"]);
    const body = await req.json();
    const parsed = cmsSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Contenu CMS invalide" }, { status: 400 });
    const created = await prisma.cmsAsset.create({
      data: {
        categorie: parsed.data.categorie,
        titre: parsed.data.titre,
        cibleTag: parsed.data.cibleTag,
        contenu: parsed.data.contenu,
        prix: parsed.data.prix,
        forces: parsed.data.forces,
        faiblesses: parsed.data.faiblesses,
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CMS_CREATED",
      entityType: "CmsAsset",
      entityId: created.id,
      details: { titre: created.titre },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création CMS" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PEDAGOGIE"]);
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const updated = await prisma.cmsAsset.update({
      where: { id: String(body.id) },
      data: {
        titre: body.titre,
        cibleTag: body.cibleTag,
        contenu: body.contenu,
        prix: body.prix,
        forces: body.forces,
        faiblesses: body.faiblesses,
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CMS_UPDATED",
      entityType: "CmsAsset",
      entityId: updated.id,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour CMS" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PEDAGOGIE"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    await prisma.cmsAsset.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CMS_DELETED",
      entityType: "CmsAsset",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression CMS" }, { status: 500 });
  }
}
