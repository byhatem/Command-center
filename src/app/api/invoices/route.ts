import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { computeInvoiceTotals, validateMatriculeFiscal } from "@/lib/tunisia-fiscal";

const lineSchema = z.object({
  designation: z.string().min(2),
  quantite: z.number().positive(),
  prixUnitaireMillimes: z.number().int().min(0),
  remisePct: z.number().min(0).max(100).default(0),
  tauxTva: z.number().min(0).max(30).default(19),
});

const createInvoiceSchema = z.object({
  type: z.enum(["DEVIS", "BC", "FACTURE", "AVOIR"]),
  schoolId: z.string().nullable().optional(),
  clientNom: z.string().min(2),
  clientMf: z.string().default(""),
  clientAdresse: z.string().default(""),
  clientEmail: z.string().default(""),
  dateEmission: z.string().nullable().optional(),
  dateEcheance: z.string().nullable().optional(),
  exonerationTva: z.boolean().default(false),
  attestationSuspensionNum: z.string().default(""),
  attestationSuspensionDate: z.string().default(""),
  applyTimbre: z.boolean().default(true),
  rsTaux: z.number().min(0).max(25).default(0),
  modePaiement: z.string().default("Virement bancaire"),
  notes: z.string().default(""),
  items: z.array(lineSchema).min(1),
});

async function generateNextNumero(type: "DEVIS" | "BC" | "FACTURE" | "AVOIR") {
  const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
  const year = settings?.exerciceActif || new Date().getFullYear();
  const prefixMap = {
    DEVIS: settings?.prefixDevis || "DEV",
    BC: settings?.prefixBc || "BC",
    FACTURE: settings?.prefixFacture || "FAC",
    AVOIR: settings?.prefixAvoir || "AV",
  };
  const prefix = `${prefixMap[type]}-${year}-`;
  const last = await prisma.invoice.findFirst({
    where: { numero: { startsWith: prefix } },
    orderBy: { numero: "desc" },
  });
  let seq = 1;
  if (last) {
    const tail = parseInt(last.numero.slice(prefix.length), 10);
    if (!Number.isNaN(tail)) seq = tail + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

export async function GET(req: Request) {
  try {
    await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "";
    const statut = searchParams.get("statut") || "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (type) where.type = type;
    if (statut) where.statut = statut;

    const [items, settings, contracts] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { dateEmission: "desc" },
        include: {
          items: { orderBy: { orderIndex: "asc" } },
          payments: { orderBy: { datePaiement: "desc" } },
          school: { select: { id: true, nom: true, telephone: true, email: true } },
        },
      }),
      prisma.companySettings.findUnique({ where: { id: "default" } }),
      prisma.school.findMany({
        where: { OR: [{ stage: "SIGNE" }, { contratFin: { not: null } }] },
        orderBy: { contratFin: "asc" },
        select: {
          id: true,
          nom: true,
          gouvernorat: true,
          stage: true,
          offreCible: true,
          nbElevesNum: true,
          montantEstimeMillimes: true,
          matriculeFiscalClient: true,
          adresse: true,
          email: true,
          telephone: true,
          contratDebut: true,
          contratFin: true,
          renouvellementAuto: true,
        },
      }),
    ]);
    return NextResponse.json({ items, settings, contracts });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    return NextResponse.json({ error: "Erreur lecture factures" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const body = await req.json();
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données document invalides", details: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;
    if (d.clientMf && !validateMatriculeFiscal(d.clientMf)) {
      return NextResponse.json(
        { error: "Format Matricule Fiscal tunisien invalide (attendu ex: 1234567/A/M/000)." },
        { status: 400 }
      );
    }

    const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
    const numero = await generateNextNumero(d.type);
    const totals = computeInvoiceTotals({
      type: d.type,
      items: d.items,
      exonerationTva: d.exonerationTva,
      applyTimbre: d.applyTimbre,
      timbreFiscalMillimes: settings?.timbreFiscalMillimes ?? 1000,
      rsTaux: d.rsTaux,
      rsSeuilMillimes: settings?.rsSeuilMillimes ?? 1000000,
    });

    const dateEmission = d.dateEmission ? new Date(d.dateEmission) : new Date();
    const dateEcheance = d.dateEcheance
      ? new Date(d.dateEcheance)
      : new Date(dateEmission.getTime() + 30 * 86400 * 1000);

    const created = await prisma.invoice.create({
      data: {
        numero,
        type: d.type,
        statut: "BROUILLON",
        locked: false,
        schoolId: d.schoolId || null,
        clientNom: d.clientNom,
        clientMf: d.clientMf,
        clientAdresse: d.clientAdresse,
        clientEmail: d.clientEmail,
        dateEmission,
        dateEcheance,
        exonerationTva: d.exonerationTva,
        attestationSuspensionNum: d.attestationSuspensionNum,
        attestationSuspensionDate: d.attestationSuspensionDate,
        totalHtMillimes: totals.totalHtMillimes,
        totalTvaMillimes: totals.totalTvaMillimes,
        timbreFiscalMillimes: totals.timbreFiscalMillimes,
        totalTtcMillimes: totals.totalTtcMillimes,
        netAPayerMillimes: totals.netAPayerMillimes,
        rsTaux: d.rsTaux,
        rsMontantMillimes: totals.rsMontantMillimes,
        modePaiement: d.modePaiement,
        notes: d.notes,
        items: {
          create: totals.lines.map((l, idx) => ({
            designation: l.designation,
            quantite: l.quantite,
            prixUnitaireMillimes: l.prixUnitaireMillimes,
            remisePct: l.remisePct,
            tauxTva: l.tauxTva,
            totalHtMillimes: l.totalHtMillimes,
            totalTvaMillimes: l.totalTvaMillimes,
            orderIndex: idx,
          })),
        },
      },
      include: { items: true, payments: true },
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: `INVOICE_CREATED_${d.type}`,
      entityType: "Invoice",
      entityId: created.id,
      details: { numero, netAPayerMillimes: totals.netAPayerMillimes },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Create invoice error:", err);
    return NextResponse.json({ error: "Erreur création document" }, { status: 500 });
  }
}
