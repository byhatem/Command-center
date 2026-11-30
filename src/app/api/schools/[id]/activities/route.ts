import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const activitySchema = z.object({
  type: z.enum(["APPEL", "EMAIL", "WHATSAPP", "DEMO", "VISITE", "NOTE"]),
  titre: z.string().min(2),
  contenu: z.string().optional(),
  dateRappel: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = activitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Activité invalide" }, { status: 400 });
    }

    const act = await prisma.activity.create({
      data: {
        schoolId: id,
        type: parsed.data.type,
        titre: parsed.data.titre,
        contenu: parsed.data.contenu || "",
        dateRappel: parsed.data.dateRappel ? new Date(parsed.data.dateRappel) : null,
      },
    });

    if (parsed.data.dateRappel) {
      await prisma.school.update({
        where: { id },
        data: { prochainRappel: new Date(parsed.data.dateRappel) },
      });
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: `ACTIVITY_${parsed.data.type}`,
      entityType: "School",
      entityId: id,
      details: { titre: parsed.data.titre },
    });

    return NextResponse.json(act, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur ajout activité" }, { status: 500 });
  }
}
