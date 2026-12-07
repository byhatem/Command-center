import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const createKrSchema = z.object({
  objectiveId: z.string().min(1),
  titre: z.string().min(2),
  unite: z.string().default("TND"),
  valeurDepart: z.number().default(0),
  valeurActuelle: z.number().default(0),
  cible: z.number().positive(),
  autoMetric: z.string().default("MANUAL"),
  syncMode: z.enum(["CUMUL", "PERIODE"]).default("CUMUL"),
  responsable: z.string().default(""),
  notes: z.string().default(""),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = createKrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Données Key Result invalides", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const created = await prisma.keyResult.create({ data: parsed.data });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE_KEY_RESULT",
      entityType: "KeyResult",
      entityId: created.id,
      details: { objectiveId: created.objectiveId, titre: created.titre },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/okrs/key-results error:", err);
    return NextResponse.json({ error: "Erreur création Key Result" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "ID manquant" }, { status: 400 });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (body.titre !== undefined) data.titre = String(body.titre);
    if (body.unite !== undefined) data.unite = String(body.unite);
    if (body.valeurDepart !== undefined) data.valeurDepart = Number(body.valeurDepart);
    if (body.valeurActuelle !== undefined) data.valeurActuelle = Number(body.valeurActuelle);
    if (body.cible !== undefined) data.cible = Math.max(0.01, Number(body.cible));
    if (body.autoMetric !== undefined) data.autoMetric = String(body.autoMetric);
    if (body.syncMode !== undefined) data.syncMode = String(body.syncMode);
    if (body.responsable !== undefined) data.responsable = String(body.responsable);
    if (body.notes !== undefined) data.notes = String(body.notes);

    const updated = await prisma.keyResult.update({ where: { id }, data });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE_KEY_RESULT",
      entityType: "KeyResult",
      entityId: id,
      details: data,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/okrs/key-results error:", err);
    return NextResponse.json({ error: "Erreur mise à jour Key Result" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID manquant" }, { status: 400 });

    await prisma.keyResult.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE_KEY_RESULT",
      entityType: "KeyResult",
      entityId: id,
      details: {},
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Suppression Key Result impossible" }, { status: 500 });
  }
}
