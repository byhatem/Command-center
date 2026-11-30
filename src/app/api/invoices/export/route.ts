import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { formatTnd } from "@/lib/tunisia-fiscal";

function csvEsc(v: unknown): string {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

export async function GET() {
  try {
    const user = await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const invoices = await prisma.invoice.findMany({
      orderBy: { dateEmission: "asc" },
    });

    const headers = [
      "Numero",
      "Type",
      "Statut",
      "Verrouille",
      "Date Emission",
      "Client",
      "Matricule Fiscal Client",
      "Exoneration TVA",
      "Attestation Suspension",
      "Total HT (TND)",
      "Total TVA (TND)",
      "Timbre Fiscal (TND)",
      "Total TTC (TND)",
      "Net a Payer (TND)",
      "Taux RS (%)",
      "Montant RS (TND)",
      "N° Certificat Tej",
      "Montant Paye (TND)",
      "Solde Restant (TND)",
      "Mode Paiement",
      "Ref Paiement",
    ];

    const lines = [headers.join(";")];
    for (const i of invoices) {
      const solde = Math.max(0, i.netAPayerMillimes - i.rsMontantMillimes - i.montantPayeMillimes);
      lines.push(
        [
          i.numero,
          i.type,
          i.statut,
          i.locked ? "Oui" : "Non",
          new Date(i.dateEmission).toISOString().slice(0, 10),
          i.clientNom,
          i.clientMf,
          i.exonerationTva ? "Oui" : "Non",
          i.attestationSuspensionNum,
          formatTnd(i.totalHtMillimes, false),
          formatTnd(i.totalTvaMillimes, false),
          formatTnd(i.timbreFiscalMillimes, false),
          formatTnd(i.totalTtcMillimes, false),
          formatTnd(i.netAPayerMillimes, false),
          i.rsTaux,
          formatTnd(i.rsMontantMillimes, false),
          i.rsCertificatTejNum,
          formatTnd(i.montantPayeMillimes, false),
          formatTnd(solde, false),
          i.modePaiement,
          i.referencePaiement,
        ]
          .map(csvEsc)
          .join(";")
      );
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SALES_JOURNAL_EXPORTED",
      entityType: "Invoice",
      details: { count: invoices.length },
    });

    return new NextResponse("\uFEFF" + lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="journal_ventes_edugo_${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Erreur export journal des ventes" }, { status: 500 });
  }
}
