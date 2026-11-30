import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const patchSchema = z.object({
  titre: z.string().min(2).optional(),
  type: z.enum(["DEMO_VISIO", "VISITE_ECOLE", "APPEL_QUALIF", "SIGNATURE"]).optional(),
  statut: z.enum(["PLANIFIE", "CONFIRME", "REALISE", "REPORTE", "ANNULE"]).optional(),
  dateDebut: z.string().optional(),
  dureeMin: z.number().int().min(10).max(480).optional(),
  lieuOuLien: z.string().optional(),
  contactNom: z.string().optional(),
  notes: z.string().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = { ...parsed.data };
    if (parsed.data.dateDebut) data.dateDebut = new Date(parsed.data.dateDebut);

    const updated = await prisma.appointment.update({
      where: { id },
      data,
      include: { school: true },
    });

    // When RDV is marked REALISE, advance school stage to DEMO_REALISEE if it was DEMO_PLANIFIEE
    if (parsed.data.statut === "REALISE" && updated.school.stage === "DEMO_PLANIFIEE") {
      await prisma.school.update({
        where: { id: updated.schoolId },
        data: { stage: "DEMO_REALISEE", probabilite: 50 },
      });
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: `APPOINTMENT_${parsed.data.statut || "UPDATED"}`,
      entityType: "Appointment",
      entityId: id,
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour RDV" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL"]);
    const { id } = await context.params;
    await prisma.appointment.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "APPOINTMENT_DELETED",
      entityType: "Appointment",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression RDV" }, { status: 500 });
  }
}
