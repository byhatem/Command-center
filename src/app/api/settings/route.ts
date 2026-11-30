import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const settingsSchema = z.object({
  raisonSociale: z.string().min(2),
  matriculeFiscal: z.string().min(5),
  codeTva: z.string().max(4),
  rne: z.string().default(""),
  adresse: z.string().default(""),
  telephone: z.string().default(""),
  email: z.string().email(),
  siteWeb: z.string().default(""),
  banque: z.string().default(""),
  ribIban: z.string().default(""),
  tvaDefaut: z.number().min(0).max(30),
  tvaFormation: z.number().min(0).max(30),
  timbreFiscalMillimes: z.number().int().min(0).max(100000),
  rsSeuilMillimes: z.number().int().min(0),
  rsTauxDefaut: z.number().min(0).max(25),
  exerciceActif: z.number().int().min(2024).max(2040),
  logoDataUrl: z.string().max(400_000).optional(),
});

export async function GET() {
  try {
    await requireUser();
    const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
    return NextResponse.json(settings);
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Paramètres fiscaux invalides" }, { status: 400 });
    }
    const updated = await prisma.companySettings.update({
      where: { id: "default" },
      data: parsed.data,
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "FISCAL_SETTINGS_UPDATED",
      entityType: "CompanySettings",
      entityId: "default",
      details: {
        matriculeFiscal: parsed.data.matriculeFiscal,
        timbreFiscalMillimes: parsed.data.timbreFiscalMillimes,
        tvaDefaut: parsed.data.tvaDefaut,
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur sauvegarde paramètres" }, { status: 500 });
  }
}
