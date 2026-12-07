import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const createTaskSchema = z.object({
  axe: z.enum(["APP_EXISTANTE", "FORMATIONS", "COMMERCIAL", "OPS_FINANCE"]),
  epic: z.string().min(2),
  milestone: z.enum(["J30_MVP", "J60_VAGUE1", "J90_PILOTES", "M6_RENTREE"]),
  titre: z.string().min(2),
  description: z.string().default(""),
  priorite: z.enum(["P0", "P1", "P2"]).default("P1"),
  statut: z.enum(["BACKLOG", "A_FAIRE", "EN_COURS", "EN_TEST", "FAIT"]).default("A_FAIRE"),
  progressionPct: z.number().int().min(0).max(100).default(0),
  debloqueVague: z.string().default("V1"),
  assignee: z.string().default(""),
  dateDebut: z.string().nullable().optional(),
  echeance: z.string().nullable().optional(),
  dependsOnIds: z.string().default(""),
  formationId: z.string().nullable().optional(),
  bloqueRaison: z.string().default(""),
  schoolId: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const axe = searchParams.get("axe") || "";
    const milestone = searchParams.get("milestone") || "";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (axe) where.axe = axe;
    if (milestone) where.milestone = milestone;

    const items = await prisma.projectTask.findMany({
      where,
      orderBy: [{ priorite: "asc" }, { milestone: "asc" }, { echeance: "asc" }, { createdAt: "asc" }],
      include: { school: { select: { id: true, nom: true, gouvernorat: true } } },
    });
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["PROJET_TECH", "COMMERCIAL", "PEDAGOGIE"]);
    const body = await req.json();
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Tâche invalide" }, { status: 400 });

    const d = parsed.data;
    const created = await prisma.projectTask.create({
      data: {
        axe: d.axe,
        epic: d.epic,
        milestone: d.milestone,
        titre: d.titre,
        description: d.description,
        priorite: d.priorite,
        statut: d.statut,
        progressionPct: d.progressionPct,
        debloqueVague: d.debloqueVague,
        assignee: d.assignee,
        dateDebut: d.dateDebut ? new Date(d.dateDebut) : null,
        echeance: d.echeance ? new Date(d.echeance) : null,
        dependsOnIds: d.dependsOnIds || "",
        formationId: d.formationId || null,
        bloqueRaison: d.bloqueRaison || "",
        schoolId: d.schoolId || null,
      },
      include: { school: { select: { id: true, nom: true, gouvernorat: true } } },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "TASK_CREATED",
      entityType: "ProjectTask",
      entityId: created.id,
      details: { titre: created.titre, priorite: created.priorite },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création tâche" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["PROJET_TECH", "COMMERCIAL", "PEDAGOGIE"]);
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ error: "ID requis" }, { status: 400 });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    for (const k of [
      "statut",
      "priorite",
      "progressionPct",
      "milestone",
      "axe",
      "titre",
      "description",
      "epic",
      "assignee",
      "debloqueVague",
      "dependsOnIds",
      "bloqueRaison",
    ]) {
      if (body[k] !== undefined) data[k] = body[k];
    }
    if (body.dateDebut !== undefined) data.dateDebut = body.dateDebut ? new Date(body.dateDebut) : null;
    if (body.echeance !== undefined) data.echeance = body.echeance ? new Date(body.echeance) : null;
    if (body.formationId !== undefined) data.formationId = body.formationId || null;
    if (body.schoolId !== undefined) data.schoolId = body.schoolId || null;
    if (data.statut === "FAIT" && data.progressionPct === undefined) data.progressionPct = 100;

    const updated = await prisma.projectTask.update({
      where: { id: String(body.id) },
      data,
      include: { school: { select: { id: true, nom: true, gouvernorat: true } } },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "TASK_UPDATED",
      entityType: "ProjectTask",
      entityId: updated.id,
      details: data,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour tâche" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["PROJET_TECH"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    await prisma.projectTask.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "TASK_DELETED",
      entityType: "ProjectTask",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression tâche" }, { status: 500 });
  }
}
