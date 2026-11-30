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

const actionSchema = z.object({
  action: z.enum([
    "VALIDATE",
    "MARK_PAID",
    "CONVERT_TO_BC",
    "CONVERT_TO_FACTURE",
    "CREATE_AVOIR",
    "UPDATE_PAYMENT",
    "SET_STATUS",
    "DUPLICATE",
    "UPDATE_DRAFT",
  ]),
  statut: z.enum(["BROUILLON", "EMISE", "ENVOYEE", "ACCEPTEE", "REFUSEE", "EXPIREE", "PARTIELLE", "PAYEE", "EN_RETARD", "ANNULEE"]).optional(),
  montantPayeMillimes: z.number().int().min(0).optional(),
  modePaiement: z.string().optional(),
  referencePaiement: z.string().optional(),
  rsCertificatTejNum: z.string().optional(),
  // Fields for UPDATE_DRAFT
  clientNom: z.string().min(2).optional(),
  clientMf: z.string().optional(),
  clientAdresse: z.string().optional(),
  clientEmail: z.string().optional(),
  schoolId: z.string().nullable().optional(),
  dateEmission: z.string().nullable().optional(),
  dateEcheance: z.string().nullable().optional(),
  exonerationTva: z.boolean().optional(),
  attestationSuspensionNum: z.string().optional(),
  attestationSuspensionDate: z.string().optional(),
  rsTaux: z.number().min(0).max(25).optional(),
  notes: z.string().optional(),
  items: z.array(lineSchema).min(1).optional(),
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
      return NextResponse.json({ error: "Action ou données invalides", details: parsed.error.flatten() }, { status: 400 });
    }

    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: { items: { orderBy: { orderIndex: "asc" } }, payments: true },
    });
    if (!inv) return NextResponse.json({ error: "Document introuvable" }, { status: 404 });

    const d = parsed.data;
    const { action } = d;

    if (action === "UPDATE_DRAFT") {
      if (inv.locked) {
        return NextResponse.json(
          { error: "Document verrouillé : impossible de modifier une facture validée. Émettez un Avoir." },
          { status: 409 }
        );
      }
      if (d.clientMf && !validateMatriculeFiscal(d.clientMf)) {
        return NextResponse.json(
          { error: "Format Matricule Fiscal tunisien invalide (attendu ex: 1234567/A/M/000)." },
          { status: 400 }
        );
      }
      const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
      const itemsToUse = d.items ?? inv.items.map((it) => ({
        designation: it.designation,
        quantite: it.quantite,
        prixUnitaireMillimes: it.prixUnitaireMillimes,
        remisePct: it.remisePct,
        tauxTva: it.tauxTva,
      }));
      const exo = d.exonerationTva ?? inv.exonerationTva;
      const rsRate = d.rsTaux ?? inv.rsTaux;
      const totals = computeInvoiceTotals({
        type: inv.type as "DEVIS" | "BC" | "FACTURE" | "AVOIR",
        items: itemsToUse,
        exonerationTva: exo,
        applyTimbre: inv.type === "FACTURE",
        timbreFiscalMillimes: settings?.timbreFiscalMillimes ?? 1000,
        rsTaux: inv.type === "FACTURE" ? rsRate : 0,
        rsSeuilMillimes: settings?.rsSeuilMillimes ?? 1000000,
      });

      const updated = await prisma.$transaction(async (tx) => {
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        return tx.invoice.update({
          where: { id },
          data: {
            schoolId: d.schoolId !== undefined ? d.schoolId : inv.schoolId,
            clientNom: d.clientNom ?? inv.clientNom,
            clientMf: d.clientMf ?? inv.clientMf,
            clientAdresse: d.clientAdresse ?? inv.clientAdresse,
            clientEmail: d.clientEmail ?? inv.clientEmail,
            dateEmission: d.dateEmission ? new Date(d.dateEmission) : inv.dateEmission,
            dateEcheance: d.dateEcheance ? new Date(d.dateEcheance) : inv.dateEcheance,
            exonerationTva: exo,
            attestationSuspensionNum: d.attestationSuspensionNum ?? inv.attestationSuspensionNum,
            attestationSuspensionDate: d.attestationSuspensionDate ?? inv.attestationSuspensionDate,
            totalHtMillimes: totals.totalHtMillimes,
            totalTvaMillimes: totals.totalTvaMillimes,
            timbreFiscalMillimes: totals.timbreFiscalMillimes,
            totalTtcMillimes: totals.totalTtcMillimes,
            netAPayerMillimes: totals.netAPayerMillimes,
            rsTaux: inv.type === "FACTURE" ? rsRate : 0,
            rsMontantMillimes: totals.rsMontantMillimes,
            modePaiement: d.modePaiement ?? inv.modePaiement,
            notes: d.notes ?? inv.notes,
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
          include: { items: { orderBy: { orderIndex: "asc" } }, payments: true },
        });
      });

      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "INVOICE_DRAFT_UPDATED",
        entityType: "Invoice",
        entityId: id,
        details: { numero: inv.numero, netAPayerMillimes: totals.netAPayerMillimes },
      });
      return NextResponse.json(updated);
    }

    if (action === "SET_STATUS") {
      if (!d.statut) return NextResponse.json({ error: "Statut requis" }, { status: 400 });
      if (inv.type === "FACTURE" && inv.locked && d.statut === "BROUILLON") {
        return NextResponse.json({ error: "Impossible de déverrouiller une facture validée." }, { status: 409 });
      }
      const updated = await prisma.invoice.update({
        where: { id },
        data: { statut: d.statut },
        include: { items: true, payments: true },
      });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: `INVOICE_STATUS_${d.statut}`,
        entityType: "Invoice",
        entityId: id,
        details: { numero: inv.numero, statut: d.statut },
      });
      return NextResponse.json(updated);
    }

    if (action === "DUPLICATE") {
      const targetType = inv.type as "DEVIS" | "BC" | "FACTURE" | "AVOIR";
      const numero = await nextSeq(targetType);
      const created = await prisma.invoice.create({
        data: {
          numero,
          type: targetType,
          statut: "BROUILLON",
          locked: false,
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
          totalHtMillimes: inv.totalHtMillimes,
          totalTvaMillimes: inv.totalTvaMillimes,
          timbreFiscalMillimes: inv.timbreFiscalMillimes,
          totalTtcMillimes: inv.totalTtcMillimes,
          netAPayerMillimes: inv.netAPayerMillimes,
          rsTaux: inv.rsTaux,
          rsMontantMillimes: inv.rsMontantMillimes,
          modePaiement: inv.modePaiement,
          notes: inv.notes,
          items: {
            create: inv.items.map((l, idx) => ({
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
        action: "INVOICE_DUPLICATED",
        entityType: "Invoice",
        entityId: created.id,
        details: { from: inv.numero, to: created.numero },
      });
      return NextResponse.json(created, { status: 201 });
    }

    if (action === "VALIDATE") {
      const updated = await prisma.invoice.update({
        where: { id },
        data: { statut: "EMISE", locked: true },
        include: { items: true, payments: true },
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
          ? Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes)
          : d.montantPayeMillimes ?? inv.montantPayeMillimes;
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
          modePaiement: d.modePaiement || inv.modePaiement,
          referencePaiement: d.referencePaiement ?? inv.referencePaiement,
          rsCertificatTejNum: d.rsCertificatTejNum ?? inv.rsCertificatTejNum,
        },
        include: { items: true, payments: true },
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
      include: { items: true, payments: true },
    });

    if (targetType === "AVOIR") {
      await prisma.invoice.update({ where: { id: inv.id }, data: { statut: "ANNULEE", locked: true } });
    } else if (inv.type === "DEVIS") {
      await prisma.invoice.update({ where: { id: inv.id }, data: { statut: "ACCEPTEE" } });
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
