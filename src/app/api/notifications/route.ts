import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

export interface NotificationItem {
  id: string;
  level: "danger" | "warning" | "info";
  category: "FACTURE" | "TEJ" | "DEVIS" | "RDV" | "RELANCE" | "CONTRAT" | "CHEQUE";
  title: string;
  detail: string;
  targetTab: "billing" | "crm" | "agenda" | "project";
  entityId?: string;
}

export async function GET() {
  try {
    await requireUser();
    const now = new Date();
    const in24h = new Date(Date.now() + 24 * 3600 * 1000);
    const in7d = new Date(Date.now() + 7 * 86400 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000);
    const in45d = new Date(Date.now() + 45 * 86400 * 1000);

    const [overdueInvoices, missingTej, staleQuotes, pendingChecks, upcomingAppts, dueRecalls, expiringContracts] =
      await Promise.all([
        prisma.invoice.findMany({
          where: {
            type: "FACTURE",
            statut: { notIn: ["PAYEE", "ANNULEE", "BROUILLON"] },
            dateEcheance: { lt: now },
          },
          take: 10,
          select: { id: true, numero: true, clientNom: true, dateEcheance: true, netAPayerMillimes: true, montantPayeMillimes: true },
        }),
        prisma.invoice.findMany({
          where: {
            type: "FACTURE",
            statut: { notIn: ["ANNULEE", "BROUILLON"] },
            rsMontantMillimes: { gt: 0 },
            rsCertificatTejNum: "",
          },
          take: 8,
          select: { id: true, numero: true, clientNom: true, rsMontantMillimes: true },
        }),
        prisma.invoice.findMany({
          where: {
            type: "DEVIS",
            statut: { in: ["BROUILLON", "ENVOYEE"] },
            dateEmission: { lt: sevenDaysAgo },
          },
          take: 8,
          select: { id: true, numero: true, clientNom: true, dateEmission: true },
        }),
        prisma.invoicePayment.findMany({
          where: {
            statut: "EN_ATTENTE",
            dateEncaissement: { lte: in7d },
          },
          take: 8,
          include: { invoice: { select: { numero: true, clientNom: true } } },
        }),
        prisma.appointment.findMany({
          where: {
            statut: { in: ["PLANIFIE", "CONFIRME"] },
            dateDebut: { gte: now, lte: in24h },
          },
          take: 8,
          include: { school: { select: { nom: true } } },
        }),
        prisma.school.findMany({
          where: {
            prochainRappel: { lte: now },
            stage: { notIn: ["SIGNE", "PERDU_REPORTE"] },
          },
          take: 8,
          select: { id: true, nom: true, prochainRappel: true },
        }),
        prisma.school.findMany({
          where: {
            contratFin: { lte: in45d },
          },
          take: 8,
          select: { id: true, nom: true, contratFin: true },
        }),
      ]);

    const items: NotificationItem[] = [];

    for (const inv of overdueInvoices) {
      items.push({
        id: `inv-${inv.id}`,
        level: "danger",
        category: "FACTURE",
        title: `Facture échue : ${inv.numero}`,
        detail: `${inv.clientNom} · échéance ${inv.dateEcheance ? new Date(inv.dateEcheance).toLocaleDateString("fr-TN") : ""}`,
        targetTab: "billing",
        entityId: inv.id,
      });
    }
    for (const chk of pendingChecks) {
      items.push({
        id: `chk-${chk.id}`,
        level: "warning",
        category: "CHEQUE",
        title: `Chèque/Traite à encaisser (${chk.recuNumero})`,
        detail: `${chk.invoice.clientNom} · ${(chk.montantMillimes / 1000).toFixed(3)} TND`,
        targetTab: "billing",
      });
    }
    for (const tj of missingTej) {
      items.push({
        id: `tej-${tj.id}`,
        level: "warning",
        category: "TEJ",
        title: `Certificat RS Tej manquant : ${tj.numero}`,
        detail: `${tj.clientNom} · RS ${(tj.rsMontantMillimes / 1000).toFixed(3)} TND`,
        targetTab: "billing",
      });
    }
    for (const q of staleQuotes) {
      items.push({
        id: `dev-${q.id}`,
        level: "info",
        category: "DEVIS",
        title: `Devis sans réponse > 7j : ${q.numero}`,
        detail: `${q.clientNom} · relance conseillée`,
        targetTab: "billing",
      });
    }
    for (const ap of upcomingAppts) {
      items.push({
        id: `ap-${ap.id}`,
        level: "info",
        category: "RDV",
        title: `RDV imminent : ${ap.titre}`,
        detail: `${ap.school.nom} · ${new Date(ap.dateDebut).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`,
        targetTab: "agenda",
      });
    }
    for (const r of dueRecalls) {
      items.push({
        id: `rec-${r.id}`,
        level: "warning",
        category: "RELANCE",
        title: `Relance CRM échue : ${r.nom}`,
        detail: `Prévue le ${r.prochainRappel ? new Date(r.prochainRappel).toLocaleDateString("fr-TN") : ""}`,
        targetTab: "crm",
        entityId: r.id,
      });
    }
    for (const c of expiringContracts) {
      items.push({
        id: `ctr-${c.id}`,
        level: "warning",
        category: "CONTRAT",
        title: `Renouvellement contrat proche : ${c.nom}`,
        detail: `Échéance ${c.contratFin ? new Date(c.contratFin).toLocaleDateString("fr-TN") : ""}`,
        targetTab: "billing",
      });
    }

    return NextResponse.json({ items, total: items.length });
  } catch {
    return NextResponse.json({ error: "Erreur notifications" }, { status: 500 });
  }
}
