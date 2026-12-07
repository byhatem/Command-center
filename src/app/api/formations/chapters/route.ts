import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const chapterSchema = z.object({
  formationId: z.string().min(1),
  ordre: z.number().int().min(1).default(1),
  titre: z.string().min(2),
  nbCours: z.number().int().min(0).default(1),
  nbExercices: z.number().int().min(0).default(10),
  auteur: z.string().default(""),
  statut: z.enum(["A_REDIGER", "EN_COURS", "INTERACTIF", "VALIDE"]).default("A_REDIGER"),
  priorite: z.enum(["CRITIQUE", "HAUTE", "NORMALE", "BASSE"]).default("NORMALE"),
  dateCible: z.string().nullable().optional(),
  dependDeId: z.string().nullable().optional(),
  notes: z.string().default(""),
});

async function syncParentFormation(formationId: string) {
  const chapters = await prisma.formationChapter.findMany({ where: { formationId } });
  if (chapters.length === 0) return null;
  const weights: Record<string, number> = { A_REDIGER: 0, EN_COURS: 35, INTERACTIF: 75, VALIDE: 100 };
  const avgPct = Math.round(
    chapters.reduce((s, c) => s + (weights[c.statut] ?? 0), 0) / chapters.length
  );
  const coursCrees = chapters
    .filter((c) => c.statut !== "A_REDIGER")
    .reduce((s, c) => s + c.nbCours, 0);
  const exercicesCrees = chapters
    .filter((c) => c.statut === "INTERACTIF" || c.statut === "VALIDE")
    .reduce((s, c) => s + c.nbExercices, 0);

  return prisma.formationModule.update({
    where: { id: formationId },
    data: {
      progressionPct: avgPct,
      coursCrees,
      exercicesCrees,
      statut:
        avgPct === 100
          ? "PUBLIE"
          : avgPct >= 75
          ? "RELECTURE"
          : avgPct >= 40
          ? "INTERACTIF"
          : avgPct > 0
          ? "REDACTION"
          : "A_PLANIFIER",
    },
  });
}

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const formationId = searchParams.get("formationId");
    if (!formationId) return NextResponse.json({ error: "formationId requis" }, { status: 400 });
    const items = await prisma.formationChapter.findMany({
      where: { formationId },
      orderBy: { ordre: "asc" },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Erreur lecture chapitres" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = chapterSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Chapitre invalide" }, { status: 400 });
    const { dateCible, dependDeId, ...rest } = parsed.data;
    const created = await prisma.formationChapter.create({
      data: {
        ...rest,
        dateCible: dateCible ? new Date(dateCible) : null,
        dependDeId: dependDeId || null,
      },
    });
    const parent = await syncParentFormation(parsed.data.formationId);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CHAPTER_CREATED",
      entityType: "FormationChapter",
      entityId: created.id,
      details: { titre: created.titre },
    });
    return NextResponse.json({ chapter: created, parent }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création chapitre" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const updated = await prisma.formationChapter.update({
      where: { id: String(body.id) },
      data: {
        titre: body.titre,
        nbCours: body.nbCours !== undefined ? Number(body.nbCours) : undefined,
        nbExercices: body.nbExercices !== undefined ? Number(body.nbExercices) : undefined,
        auteur: body.auteur,
        statut: body.statut,
        priorite: body.priorite,
        dateCible: body.dateCible !== undefined ? (body.dateCible ? new Date(body.dateCible) : null) : undefined,
        dependDeId: body.dependDeId !== undefined ? (body.dependDeId || null) : undefined,
        notes: body.notes,
      },
    });
    const parent = await syncParentFormation(updated.formationId);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CHAPTER_UPDATED",
      entityType: "FormationChapter",
      entityId: updated.id,
    });
    return NextResponse.json({ chapter: updated, parent });
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour chapitre" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const existing = await prisma.formationChapter.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    await prisma.formationChapter.delete({ where: { id } });
    const parent = await syncParentFormation(existing.formationId);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CHAPTER_DELETED",
      entityType: "FormationChapter",
      entityId: id,
    });
    return NextResponse.json({ ok: true, parent });
  } catch {
    return NextResponse.json({ error: "Erreur suppression chapitre" }, { status: 500 });
  }
}
