import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";
import { generatePaymentReceiptPdf } from "@/lib/invoice-pdf";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string; paymentId: string }> }
) {
  try {
    await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { id, paymentId } = await context.params;
    const [payment, invoice, settings] = await Promise.all([
      prisma.invoicePayment.findUnique({ where: { id: paymentId } }),
      prisma.invoice.findUnique({ where: { id } }),
      prisma.companySettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!payment || !invoice || payment.invoiceId !== invoice.id) {
      return NextResponse.json({ error: "Reçu introuvable" }, { status: 404 });
    }

    const pdfBytes = await generatePaymentReceiptPdf(
      {
        recuNumero: payment.recuNumero,
        montantMillimes: payment.montantMillimes,
        datePaiement: payment.datePaiement,
        dateEncaissement: payment.dateEncaissement,
        modePaiement: payment.modePaiement,
        banque: payment.banque,
        reference: payment.reference,
        statut: payment.statut,
        notes: payment.notes,
        invoiceNumero: invoice.numero,
        clientNom: invoice.clientNom,
        clientMf: invoice.clientMf,
        clientAdresse: invoice.clientAdresse,
        invoiceNetAPayerMillimes: invoice.netAPayerMillimes,
        invoiceRsMillimes: invoice.rsMontantMillimes,
        totalEncaisseMillimes: invoice.montantPayeMillimes,
      },
      {
        raisonSociale: settings?.raisonSociale || "EDUGO EdTech SARL",
        matriculeFiscal: settings?.matriculeFiscal || "1854321/A/M/000",
        rne: settings?.rne || "B0123452026",
        adresse: settings?.adresse || "Les Berges du Lac 2, 1053 Tunis",
        telephone: settings?.telephone || "+216 71 000 000",
        email: settings?.email || "benyoussef.tm@gmail.com",
        siteWeb: settings?.siteWeb || "https://edugo.tn",
        banque: settings?.banque || "BIAT",
        ribIban: settings?.ribIban || "",
        logoDataUrl: settings?.logoDataUrl || "",
      }
    );

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${payment.recuNumero}.pdf"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Erreur génération reçu PDF" }, { status: 500 });
  }
}
