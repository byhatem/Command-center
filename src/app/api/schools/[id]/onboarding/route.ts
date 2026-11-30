import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { DEFAULT_ONBOARDING_48H } from "@/lib/constants";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const { id } = await context.params;
    const count = await prisma.onboardingStep.count({ where: { schoolId: id } });
    if (count === 0) {
      await prisma.onboardingStep.createMany({
        data: DEFAULT_ONBOARDING_48H.map((s) => ({ schoolId: id, ...s })),
      });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "ONBOARDING_48H_STARTED",
        entityType: "School",
        entityId: id,
      });
    }
    const steps = await prisma.onboardingStep.findMany({
      where: { schoolId: id },
      orderBy: { ordre: "asc" },
    });
    return NextResponse.json({ steps }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création onboarding" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    if (!body?.stepId) return NextResponse.json({ error: "stepId requis" }, { status: 400 });
    const terminee = Boolean(body.terminee);
    const updated = await prisma.onboardingStep.update({
      where: { id: String(body.stepId) },
      data: { terminee, termineeLe: terminee ? new Date() : null },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: terminee ? "ONBOARDING_STEP_DONE" : "ONBOARDING_STEP_REOPENED",
      entityType: "OnboardingStep",
      entityId: updated.id,
      details: { titre: updated.titre },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour étape onboarding" }, { status: 500 });
  }
}
