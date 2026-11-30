import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { DEFAULT_ONBOARDING_48H } from "@/lib/constants";

const STAGE_PROBS: Record<string, number> = {
  A_CONTACTER: 5,
  CONTACTE: 15,
  DEMO_PLANIFIEE: 35,
  DEMO_REALISEE: 50,
  DEVIS_PILOTE: 70,
  NEGOCIATION: 85,
  SIGNE: 100,
  PERDU_REPORTE: 0,
};

const updateSchoolSchema = z.object({
  stage: z.enum([
    "A_CONTACTER",
    "CONTACTE",
    "DEMO_PLANIFIEE",
    "DEMO_REALISEE",
    "DEVIS_PILOTE",
    "NEGOCIATION",
    "SIGNE",
    "PERDU_REPORTE",
  ]).optional(),
  vague: z.enum(["V1", "V2", "V3"]).optional(),
  offreCible: z.enum(["PILOTE", "B2B", "B2B2C_0DT"]).optional(),
  montantEstimeMillimes: z.number().int().min(0).optional(),
  probabilite: z.number().int().min(0).max(100).optional(),
  prochainRappel: z.string().nullable().optional(),
  telephone: z.string().optional(),
  email: z.string().optional(),
  siteWeb: z.string().optional(),
  directeurFondateur: z.string().optional(),
  matriculeFiscalClient: z.string().optional(),
  adresse: z.string().optional(),
  nbElevesNum: z.number().int().min(1).max(20000).optional(),
  prioriteProspection: z.enum(["Haute", "Moyenne", "Secondaire"]).optional(),
  commentaires: z.string().optional(),
  motifPerte: z.string().nullable().optional(),
  assignedTo: z.string().optional(),
  contratDebut: z.string().nullable().optional(),
  contratFin: z.string().nullable().optional(),
  renouvellementAuto: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser();
    const { id } = await context.params;
    const school = await prisma.school.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: { createdAt: "desc" } },
        activities: { orderBy: { createdAt: "desc" } },
        appointments: { orderBy: { dateDebut: "asc" } },
        onboardingSteps: { orderBy: { ordre: "asc" } },
        documents: { orderBy: { createdAt: "desc" } },
        invoices: { orderBy: { dateEmission: "desc" } },
      },
    });
    if (!school) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    return NextResponse.json(school);
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH", "FINANCE_COMPTA"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides", details: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = { ...d };
    if (d.stage && d.probabilite === undefined) {
      updateData.probabilite = STAGE_PROBS[d.stage] ?? 5;
    }
    if (d.prochainRappel !== undefined) {
      updateData.prochainRappel = d.prochainRappel ? new Date(d.prochainRappel) : null;
    }
    if (d.contratDebut !== undefined) {
      updateData.contratDebut = d.contratDebut ? new Date(d.contratDebut) : null;
    }
    if (d.contratFin !== undefined) {
      updateData.contratFin = d.contratFin ? new Date(d.contratFin) : null;
    }

    const updated = await prisma.school.update({
      where: { id },
      data: updateData,
    });

    // Auto-create 48h Onboarding checklist when a school signs!
    if (d.stage === "SIGNE") {
      const existingSteps = await prisma.onboardingStep.count({ where: { schoolId: id } });
      if (existingSteps === 0) {
        await prisma.onboardingStep.createMany({
          data: DEFAULT_ONBOARDING_48H.map((s) => ({ schoolId: id, ...s })),
        });
      }
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: d.stage ? `SCHOOL_STAGE_${d.stage}` : "SCHOOL_UPDATED",
      entityType: "School",
      entityId: id,
      details: d as Record<string, unknown>,
    });

    return NextResponse.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    return NextResponse.json({ error: "Erreur mise à jour école" }, { status: 500 });
  }
}
