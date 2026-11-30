import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const expenseSchema = z.object({
  fournisseur: z.string().min(2),
  fournisseurMf: z.string().default(""),
  categorie: z
    .enum([
      "HEBERGEMENT_CLOUD",
      "PRESTATAIRE_PEDAGO",
      "MARKETING",
      "TELECOM",
      "LOYER_BUREAU",
      "JURIDIQUE_COMPTA",
      "AUTRE",
    ])
    .default("HEBERGEMENT_CLOUD"),
  description: z.string().min(2),
  dateDepense: z.string().optional(),
  montantHtMillimes: z.number().int().min(0),
  tauxTva: z.number().min(0).max(30).default(19),
  timbreMillimes: z.number().int().min(0).default(1000),
  rsMontantMillimes: z.number().int().min(0).default(0),
  statut: z.enum(["A_PAYER", "PAYEE"]).default("PAYEE"),
  modePaiement: z.string().default("Virement bancaire"),
  reference: z.string().default(""),
});

export async function GET(req: Request) {
  try {
    await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month") || ""; // YYYY-MM

    const [expenses, invoices] = await Promise.all([
      prisma.expense.findMany({ orderBy: { dateDepense: "desc" } }),
      prisma.invoice.findMany({
        where: { type: { in: ["FACTURE", "AVOIR"] }, statut: { notIn: ["BROUILLON", "ANNULEE"] } },
        select: {
          id: true,
          numero: true,
          type: true,
          dateEmission: true,
          totalHtMillimes: true,
          totalTvaMillimes: true,
          timbreFiscalMillimes: true,
          totalTtcMillimes: true,
          rsMontantMillimes: true,
          montantPayeMillimes: true,
        },
      }),
    ]);

    const matchMonth = (dt: Date) => {
      if (!month) return true;
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}` === month;
    };

    const filteredExpenses = expenses.filter((e) => matchMonth(new Date(e.dateDepense)));
    const filteredInvoices = invoices.filter((i) => matchMonth(new Date(i.dateEmission)));

    const caHtMillimes = filteredInvoices.reduce(
      (s, i) => s + (i.type === "AVOIR" ? -i.totalHtMillimes : i.totalHtMillimes),
      0
    );
    const tvaCollecteeMillimes = filteredInvoices.reduce(
      (s, i) => s + (i.type === "AVOIR" ? -i.totalTvaMillimes : i.totalTvaMillimes),
      0
    );
    const timbreCollecteMillimes = filteredInvoices.reduce(
      (s, i) => s + (i.type === "AVOIR" ? 0 : i.timbreFiscalMillimes),
      0
    );
    const rsClientsMillimes = filteredInvoices.reduce(
      (s, i) => s + (i.type === "AVOIR" ? 0 : i.rsMontantMillimes),
      0
    );

    const depensesHtMillimes = filteredExpenses.reduce((s, e) => s + e.montantHtMillimes, 0);
    const tvaDeductibleMillimes = filteredExpenses.reduce((s, e) => s + e.montantTvaMillimes, 0);
    const rsFournisseursMillimes = filteredExpenses.reduce((s, e) => s + e.rsMontantMillimes, 0);
    const tvaNetteAPayerMillimes = tvaCollecteeMillimes - tvaDeductibleMillimes;
    const totalDeclarationMensuelleMillimes =
      Math.max(0, tvaNetteAPayerMillimes) + timbreCollecteMillimes + rsFournisseursMillimes;

    return NextResponse.json({
      items: filteredExpenses,
      declaration: {
        month: month || "TOUS",
        caHtMillimes,
        depensesHtMillimes,
        margeNetteHtMillimes: caHtMillimes - depensesHtMillimes,
        tvaCollecteeMillimes,
        tvaDeductibleMillimes,
        tvaNetteAPayerMillimes,
        timbreCollecteMillimes,
        rsClientsMillimes,
        rsFournisseursMillimes,
        totalDeclarationMensuelleMillimes,
        nbFactures: filteredInvoices.length,
        nbDepenses: filteredExpenses.length,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    return NextResponse.json({ error: "Erreur lecture dépenses & déclaration" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dépense invalide", details: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;
    const montantTvaMillimes = Math.round((d.montantHtMillimes * d.tauxTva) / 100);
    const montantTtcMillimes = d.montantHtMillimes + montantTvaMillimes + d.timbreMillimes;

    const created = await prisma.expense.create({
      data: {
        fournisseur: d.fournisseur,
        fournisseurMf: d.fournisseurMf,
        categorie: d.categorie,
        description: d.description,
        dateDepense: d.dateDepense ? new Date(d.dateDepense) : new Date(),
        montantHtMillimes: d.montantHtMillimes,
        tauxTva: d.tauxTva,
        montantTvaMillimes,
        timbreMillimes: d.timbreMillimes,
        montantTtcMillimes,
        rsMontantMillimes: d.rsMontantMillimes,
        statut: d.statut,
        modePaiement: d.modePaiement,
        reference: d.reference,
      },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "EXPENSE_CREATED",
      entityType: "Expense",
      entityId: created.id,
      details: { fournisseur: created.fournisseur, montantTtcMillimes },
    });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erreur création dépense" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const body = await req.json();
    if (!body?.id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    const updated = await prisma.expense.update({
      where: { id: String(body.id) },
      data: { statut: body.statut, reference: body.reference },
    });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "EXPENSE_UPDATED",
      entityType: "Expense",
      entityId: updated.id,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour dépense" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requis" }, { status: 400 });
    await prisma.expense.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "EXPENSE_DELETED",
      entityType: "Expense",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur suppression dépense" }, { status: 500 });
  }
}
