import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const createPaymentSchema = z.object({
  montantMillimes: z.number().int().positive(),
  datePaiement: z.string().optional(),
  dateEncaissement: z.string().nullable().optional(),
  modePaiement: z.string().min(2).default("Virement bancaire"),
  banque: z.string().default(""),
  reference: z.string().default(""),
  statut: z.enum(["ENCAISSE", "EN_ATTENTE", "IMPAYE"]).default("ENCAISSE"),
  notes: z.string().default(""),
});

async function generateRecuNumero() {
  const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
  const year = settings?.exerciceActif || new Date().getFullYear();
  const prefix = `REC-${year}-`;
  const last = await prisma.invoicePayment.findFirst({
    where: { recuNumero: { startsWith: prefix } },
    orderBy: { recuNumero: "desc" },
  });
  let seq = 1;
  if (last) {
    const tail = parseInt(last.recuNumero.slice(prefix.length), 10);
    if (!Number.isNaN(tail)) seq = tail + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

async function syncInvoicePaymentState(invoiceId: string) {
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (!inv) return null;

  const encaisseTotal = inv.payments
    .filter((p) => p.statut === "ENCAISSE")
    .reduce((sum, p) => sum + p.montantMillimes, 0);

  const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
  let nextStatut = inv.statut;
  if (inv.statut !== "ANNULEE") {
    if (encaisseTotal >= netDu && netDu > 0) {
      nextStatut = "PAYEE";
    } else if (encaisseTotal > 0) {
      nextStatut = "PARTIELLE";
    } else if (inv.locked) {
      nextStatut = "EMISE";
    }
  }

  return prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      montantPayeMillimes: encaisseTotal,
      statut: nextStatut,
      locked: inv.payments.length > 0 ? true : inv.locked,
    },
    include: {
      items: { orderBy: { orderIndex: "asc" } },
      payments: { orderBy: { datePaiement: "desc" } },
    },
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { id } = await context.params;
    const inv = await prisma.invoice.findUnique({ where: { id } });
    if (!inv) return NextResponse.json({ error: "Facture introuvable" }, { status: 404 });

    const body = await req.json();
    const parsed = createPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Règlement invalide", details: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;
    const recuNumero = await generateRecuNumero();

    const payment = await prisma.invoicePayment.create({
      data: {
        invoiceId: id,
        recuNumero,
        montantMillimes: d.montantMillimes,
        datePaiement: d.datePaiement ? new Date(d.datePaiement) : new Date(),
        dateEncaissement: d.dateEncaissement ? new Date(d.dateEncaissement) : null,
        modePaiement: d.modePaiement,
        banque: d.banque,
        reference: d.reference,
        statut: d.statut,
        notes: d.notes,
      },
    });

    const updatedInvoice = await syncInvoicePaymentState(id);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PAYMENT_RECORDED",
      entityType: "InvoicePayment",
      entityId: payment.id,
      details: { invoiceNumero: inv.numero, recuNumero, montantMillimes: d.montantMillimes, statut: d.statut },
    });

    return NextResponse.json({ payment, invoice: updatedInvoice }, { status: 201 });
  } catch (err) {
    console.error("Create payment error:", err);
    return NextResponse.json({ error: "Erreur enregistrement règlement" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const { id } = await context.params;
    const body = await req.json();
    if (!body?.paymentId) return NextResponse.json({ error: "paymentId requis" }, { status: 400 });

    const updatedPayment = await prisma.invoicePayment.update({
      where: { id: String(body.paymentId) },
      data: {
        statut: body.statut,
        dateEncaissement:
          body.statut === "ENCAISSE" && !body.dateEncaissement
            ? new Date()
            : body.dateEncaissement
            ? new Date(body.dateEncaissement)
            : undefined,
        reference: body.reference,
        notes: body.notes,
      },
    });

    const updatedInvoice = await syncInvoicePaymentState(id);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PAYMENT_UPDATED",
      entityType: "InvoicePayment",
      entityId: updatedPayment.id,
      details: { statut: updatedPayment.statut },
    });

    return NextResponse.json({ payment: updatedPayment, invoice: updatedInvoice });
  } catch {
    return NextResponse.json({ error: "Erreur mise à jour règlement" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const paymentId = searchParams.get("paymentId");
    if (!paymentId) return NextResponse.json({ error: "paymentId requis" }, { status: 400 });

    await prisma.invoicePayment.delete({ where: { id: paymentId } });
    const updatedInvoice = await syncInvoicePaymentState(id);
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "PAYMENT_DELETED",
      entityType: "InvoicePayment",
      entityId: paymentId,
    });
    return NextResponse.json({ ok: true, invoice: updatedInvoice });
  } catch {
    return NextResponse.json({ error: "Erreur suppression règlement" }, { status: 500 });
  }
}
