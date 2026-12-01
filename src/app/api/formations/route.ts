import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { textMatch } from "@/lib/db-search";
import { logAudit, requireUser } from "@/lib/security";

const updateFormationSchema = z.object({
  id: z.string(),
  statut: z.enum(["A_PLANIFIER", "REDACTION", "INTERACTIF", "RELECTURE", "PUBLIE"]).optional(),
  progressionPct: z.number().int().min(0).max(100).optional(),
  mvpPrioritaire: z.boolean().optional(),
  coursCrees: z.number().int().min(0).optional(),
  exercicesCrees: z.number().int().min(0).optional(),
  redacteur: z.string().optional(),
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
      include: { _count: { select: { chapters: true } } },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["PEDAGOGIE", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = updateFormationSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

    const { id, ...data } = parsed.data;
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
