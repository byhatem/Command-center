import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { textMatch } from "@/lib/db-search";
import { logAudit, requireUser } from "@/lib/security";

const createFormationSchema = z.object({
  cnpCode: z.string().default(""),
  cycle: z.string().min(2).default("Primaire"),
  niveau: z.string().min(2),
  section: z.string().default("Tronc commun"),
  matiere: z.string().min(2),
  titre: z.string().min(2),
  nbCoursManuel: z.number().int().min(0).default(10),
  nbExercicesManuel: z.number().int().min(0).default(60),
  pages: z.number().int().min(0).default(120),
  mvpPrioritaire: z.boolean().default(false),
  priorite: z.enum(["CRITIQUE", "HAUTE", "NORMALE", "BASSE"]).default("NORMALE"),
  redacteur: z.string().default(""),
  relecteur: z.string().default(""),
  dateDebut: z.string().nullable().optional(),
  dateCible: z.string().nullable().optional(),
  dependDeId: z.string().nullable().optional(),
  notes: z.string().default(""),
});

const updateFormationSchema = z.object({
  id: z.string(),
  statut: z.enum(["A_PLANIFIER", "REDACTION", "INTERACTIF", "RELECTURE", "PUBLIE"]).optional(),
  progressionPct: z.number().int().min(0).max(100).optional(),
  mvpPrioritaire: z.boolean().optional(),
  coursCrees: z.number().int().min(0).optional(),
  exercicesCrees: z.number().int().min(0).optional(),
  redacteur: z.string().optional(),
  relecteur: z.string().optional(),
  priorite: z.enum(["CRITIQUE", "HAUTE", "NORMALE", "BASSE"]).optional(),
  dateDebut: z.string().nullable().optional(),
  dateCible: z.string().nullable().optional(),
  dependDeId: z.string().nullable().optional(),
  bloqueRaison: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const mvp = searchParams.get("mvp") === "1";
    const statut = searchParams.get("statut") || "";
    const q = (searchParams.get("q") || "").trim();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (mvp) where.mvpPrioritaire = true;
    if (statut) where.statut = statut;
    if (q) {
      where.OR = [
        { titre: textMatch(q) },
        { matiere: textMatch(q) },
        { niveau: textMatch(q) },
        { section: textMatch(q) },
      ];
    }

    const items = await prisma.formationModule.findMany({
      where,
      orderBy: [{ mvpPrioritaire: "desc" }, { niveau: "asc" }, { matiere: "asc" }],
      include: {
        _count: { select: { chapters: true } },
        chapters: {
          orderBy: { ordre: "asc" },
          select: {
            id: true,
            ordre: true,
            titre: true,
            statut: true,
            priorite: true,
            dateCible: true,
            dependDeId: true,
            auteur: true,
            nbCours: true,
            nbExercices: true,
          },
        },
      },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = createFormationSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });
    const d = parsed.data;
    const created = await prisma.formationModule.create({
      data: {
        cnpCode: d.cnpCode,
        cycle: d.cycle,
        niveau: d.niveau,
        section: d.section,
        matiere: d.matiere,
        titre: d.titre,
        nbCoursManuel: d.nbCoursManuel,
        nbExercicesManuel: d.nbExercicesManuel,
        pages: d.pages,
        mvpPrioritaire: d.mvpPrioritaire,
        priorite: d.priorite,
        redacteur: d.redacteur,
        relecteur: d.relecteur,
        dateDebut: d.dateDebut ? new Date(d.dateDebut) : null,
        dateCible: d.dateCible ? new Date(d.dateCible) : null,
        dependDeId: d.dependDeId || null,
        notes: d.notes,
      },
      include: {
        _count: { select: { chapters: true } },
        chapters: { orderBy: { ordre: "asc" } },
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "FORMATION_CREATED",
      entityType: "FormationModule",
      entityId: created.id,
      details: { titre: created.titre, niveau: created.niveau },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création formation" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = updateFormationSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

    const { id, dateDebut, dateCible, dependDeId, ...rest } = parsed.data;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = { ...rest };
    if (dateDebut !== undefined) data.dateDebut = dateDebut ? new Date(dateDebut) : null;
    if (dateCible !== undefined) data.dateCible = dateCible ? new Date(dateCible) : null;
    if (dependDeId !== undefined) data.dependDeId = dependDeId || null;

    if (data.statut && data.progressionPct === undefined) {
      const map: Record<string, number> = {
        A_PLANIFIER: 0,
        REDACTION: 25,
        INTERACTIF: 60,
        RELECTURE: 85,
        PUBLIE: 100,
      };
      data.progressionPct = map[data.statut] ?? 0;
    }

    const updated = await prisma.formationModule.update({
      where: { id },
      data,
      include: {
        _count: { select: { chapters: true } },
        chapters: {
          orderBy: { ordre: "asc" },
          select: {
            id: true,
            ordre: true,
            titre: true,
            statut: true,
            priorite: true,
            dateCible: true,
            dependDeId: true,
            auteur: true,
            nbCours: true,
            nbExercices: true,
          },
        },
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "FORMATION_UPDATED",
      entityType: "FormationModule",
      entityId: id,
      details: data as Record<string, unknown>,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour formation" }, { status: 500 });
  }
}
