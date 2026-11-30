import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

export async function GET() {
  try {
    await requireUser();
    const now = new Date();
    const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 23, 59, 59);
    const fiveDaysAgo = new Date(Date.now() - 5 * 86400 * 1000);

    const [dueSchools, pendingActivities, staleDeals] = await Promise.all([
      prisma.school.findMany({
        where: {
          prochainRappel: { lte: endOfTomorrow },
          stage: { notIn: ["SIGNE", "PERDU_REPORTE"] },
        },
        orderBy: { prochainRappel: "asc" },
        take: 40,
        select: {
          id: true,
          nom: true,
          gouvernorat: true,
          vague: true,
          stage: true,
          telephone: true,
          email: true,
          directeurFondateur: true,
          prochainRappel: true,
          montantEstimeMillimes: true,
          assignedTo: true,
        },
      }),
      prisma.activity.findMany({
        where: {
          terminee: false,
          dateRappel: { lte: endOfTomorrow },
        },
        orderBy: { dateRappel: "asc" },
        take: 30,
        include: {
          school: { select: { id: true, nom: true, gouvernorat: true, telephone: true, stage: true } },
        },
      }),
      prisma.school.findMany({
        where: {
          stage: { in: ["CONTACTE", "DEMO_REALISEE", "DEVIS_PILOTE", "NEGOCIATION"] },
          updatedAt: { lte: fiveDaysAgo },
        },
        orderBy: { updatedAt: "asc" },
        take: 25,
        select: {
          id: true,
          nom: true,
          gouvernorat: true,
          vague: true,
          stage: true,
          telephone: true,
          montantEstimeMillimes: true,
          updatedAt: true,
        },
      }),
    ]);

    return NextResponse.json({ dueSchools, pendingActivities, staleDeals });
  } catch {
    return NextResponse.json({ error: "Erreur lecture inbox commerciale" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    if (body?.activityId) {
      const updated = await prisma.activity.update({
        where: { id: String(body.activityId) },
        data: { terminee: Boolean(body.terminee ?? true) },
      });
      return NextResponse.json(updated);
    }
    return NextResponse.json({ error: "activityId requis" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour tâche" }, { status: 500 });
  }
}
