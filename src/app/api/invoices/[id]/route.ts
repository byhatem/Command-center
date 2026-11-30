import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { computeInvoiceTotals } from "@/lib/tunisia-fiscal";

const actionSchema = z.object({
  action: z.enum(["VALIDATE", "MARK_PAID", "CONVERT_TO_BC", "CONVERT_TO_FACTURE", "CREATE_AVOIR", "UPDATE_PAYMENT"]),
  montantPayeMillimes: z.number().int().min(0).optional(),
  modePaiement: z.string().optional(),
  referencePaiement: z.string().optional(),
  rsCertificatTejNum: z.string().optional(),
});

async function nextSeq(type: "DEVIS" | "BC" | "FACTURE" | "AVOIR") {
  const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
  const year = settings?.exerciceActif || new Date().getFullYear();
  const map = {
    DEVIS: settings?.prefixDevis || "DEV",
    BC: settings?.prefixBc || "BC",
    FACTURE: settings?.prefixFacture || "FAC",
    AVOIR: settings?.prefixAvoir || "AV",
  };
  const prefix = `${map[type]}-${year}-`;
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Action invalide" }, { status: 400 });
    }

    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: { items: { orderBy: { orderIndex: "asc" } } },
    });
    if (!inv) return NextResponse.json({ error: "Document introuvable" }, { status: 404 });

    const { action } = parsed.data;

    if (action === "VALIDATE") {
      const updated = await prisma.invoice.update({
        where: { id },
        data: { statut: "EMISE", locked: true },
        include: { items: true },
      });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "INVOICE_VALIDATED_LOCKED",
        entityType: "Invoice",
        entityId: id,
        details: { numero: inv.numero },
      });
      return NextResponse.json(updated);
    }

    if (action === "MARK_PAID" || action === "UPDATE_PAYMENT") {
      const paid =
        action === "MARK_PAID"
          ? inv.netAPayerMillimes - inv.rsMontantMillimes
          : parsed.data.montantPayeMillimes ?? inv.montantPayeMillimes;
      const newStatut =
        paid + inv.rsMontantMillimes >= inv.netAPayerMillimes
          ? "PAYEE"
          : paid > 0
          ? "PARTIELLE"
          : inv.statut;
      const updated = await prisma.invoice.update({
        where: { id },
        data: {
          montantPayeMillimes: paid,
          statut: newStatut,
          locked: true,
          modePaiement: parsed.data.modePaiement || inv.modePaiement,
          referencePaiement: parsed.data.referencePaiement ?? inv.referencePaiement,
          rsCertificatTejNum: parsed.data.rsCertificatTejNum ?? inv.rsCertificatTejNum,
        },
        include: { items: true },
      });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: `INVOICE_${newStatut}`,
        entityType: "Invoice",
        entityId: id,
        details: { numero: inv.numero, paid },
      });
      return NextResponse.json(updated);
    }

    // Document chain conversions (DEVIS -> BC -> FACTURE -> AVOIR)
    const targetType =
      action === "CONVERT_TO_BC"
        ? "BC"
        : action === "CONVERT_TO_FACTURE"
        ? "FACTURE"
        : "AVOIR";

    const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
    const numero = await nextSeq(targetType);
    const totals = computeInvoiceTotals({
      type: targetType,
      items: inv.items.map((it) => ({
        designation: it.designation,
        quantite: it.quantite,
        prixUnitaireMillimes: it.prixUnitaireMillimes,
        remisePct: it.remisePct,
        tauxTva: it.tauxTva,
      })),
      exonerationTva: inv.exonerationTva,
      applyTimbre: targetType === "FACTURE",
      timbreFiscalMillimes: settings?.timbreFiscalMillimes ?? 1000,
      rsTaux: targetType === "FACTURE" ? settings?.rsTauxDefaut ?? 1.5 : 0,
      rsSeuilMillimes: settings?.rsSeuilMillimes ?? 1000000,
    });

    const created = await prisma.invoice.create({
      data: {
        numero,
        type: targetType,
        statut: targetType === "AVOIR" ? "EMISE" : "BROUILLON",
        locked: targetType === "AVOIR",
        schoolId: inv.schoolId,
        clientNom: inv.clientNom,
        clientMf: inv.clientMf,
        clientAdresse: inv.clientAdresse,
        clientEmail: inv.clientEmail,
        dateEmission: new Date(),
        dateEcheance: new Date(Date.now() + 30 * 86400 * 1000),
        sourceDocumentId: inv.id,
        sourceNumero: inv.numero,
        exonerationTva: inv.exonerationTva,
        attestationSuspensionNum: inv.attestationSuspensionNum,
        attestationSuspensionDate: inv.attestationSuspensionDate,
        totalHtMillimes: totals.totalHtMillimes,
        totalTvaMillimes: totals.totalTvaMillimes,
        timbreFiscalMillimes: totals.timbreFiscalMillimes,
        totalTtcMillimes: totals.totalTtcMillimes,
        netAPayerMillimes: totals.netAPayerMillimes,
        rsTaux: targetType === "FACTURE" ? settings?.rsTauxDefaut ?? 1.5 : 0,
        rsMontantMillimes: totals.rsMontantMillimes,
        modePaiement: inv.modePaiement,
        notes:
          targetType === "AVOIR"
            ? `Avoir annulant/rectifiant la facture ${inv.numero}.`
            : `Généré depuis ${inv.numero}.`,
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
      include: { items: true },
    });

    if (targetType === "AVOIR") {
      await prisma.invoice.update({ where: { id: inv.id }, data: { statut: "ANNULEE", locked: true } });
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: `INVOICE_${action}`,
      entityType: "Invoice",
      entityId: created.id,
      details: { from: inv.numero, to: created.numero },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Invoice action error:", err);
    return NextResponse.json({ error: "Erreur opération document" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["FINANCE_COMPTA"]);
    const { id } = await context.params;
    const inv = await prisma.invoice.findUnique({ where: { id } });
    if (!inv) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    if (inv.locked) {
      return NextResponse.json(
        { error: "Interdit par la loi comptable : une facture validée ne peut pas être supprimée. Émettez un Avoir." },
        { status: 409 }
      );
    }
    await prisma.invoice.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "INVOICE_DRAFT_DELETED",
      entityType: "Invoice",
      entityId: id,
      details: { numero: inv.numero },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }
}
