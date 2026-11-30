import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const bulkSchema = z.object({
  ids: z.array(z.string()).min(1).max(660),
  vague: z.enum(["V1", "V2", "V3"]).optional(),
  stage: z
    .enum([
      "A_CONTACTER",
      "CONTACTE",
      "DEMO_PLANIFIEE",
      "DEMO_REALISEE",
      "DEVIS_PILOTE",
      "NEGOCIATION",
      "SIGNE",
      "PERDU_REPORTE",
    ])
    .optional(),
  prioriteProspection: z.enum(["Haute", "Moyenne", "Secondaire"]).optional(),
  assignedTo: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Action groupée invalide" }, { status: 400 });
    }
    const { ids, ...fields } = parsed.data;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (fields.vague) data.vague = fields.vague;
    if (fields.stage) data.stage = fields.stage;
    if (fields.prioriteProspection) data.prioriteProspection = fields.prioriteProspection;
    if (fields.assignedTo !== undefined) data.assignedTo = fields.assignedTo;

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Aucun champ à modifier" }, { status: 400 });
    }

    const result = await prisma.school.updateMany({
      where: { id: { in: ids } },
      data,
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SCHOOLS_BULK_UPDATED",
      entityType: "School",
      details: { count: result.count, data },
    });

    return NextResponse.json({ count: result.count });
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour groupée" }, { status: 500 });
  }
}
