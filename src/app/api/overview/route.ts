import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

export async function GET() {
  try {
    await requireUser();

    const [schools, invoices, formations, tasks, auditLogs] = await Promise.all([
      prisma.school.findMany({
        select: {
          id: true,
          segmentCible: true,
          vague: true,
          stage: true,
          prioriteProspection: true,
          plateformeEleve: true,
          montantEstimeMillimes: true,
          probabilite: true,
          gouvernorat: true,
          prochainRappel: true,
        },
      }),
      prisma.invoice.findMany({
        select: {
          id: true,
          numero: true,
          type: true,
          statut: true,
          totalHtMillimes: true,
          totalTtcMillimes: true,
          netAPayerMillimes: true,
          montantPayeMillimes: true,
          rsMontantMillimes: true,
          dateEmission: true,
        },
      }),
      prisma.formationModule.findMany({
        select: {
          id: true,
          mvpPrioritaire: true,
          statut: true,
          progressionPct: true,
          niveau: true,
        },
      }),
      prisma.projectTask.findMany({
        orderBy: [{ priorite: "asc" }, { createdAt: "asc" }],
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const stages: Record<string, { count: number; totalMillimes: number; weightedMillimes: number }> = {};
    const waves: Record<string, { total: number; contacted: number; signed: number }> = {
      V1: { total: 0, contacted: 0, signed: 0 },
      V2: { total: 0, contacted: 0, signed: 0 },
      V3: { total: 0, contacted: 0, signed: 0 },
    };

    let pipelineWeightedMillimes = 0;
    let signedArrMillimes = 0;
    let recallsDue = 0;
    const now = new Date();

    for (const s of schools) {
      if (!stages[s.stage]) stages[s.stage] = { count: 0, totalMillimes: 0, weightedMillimes: 0 };
      const w = Math.round((s.montantEstimeMillimes * s.probabilite) / 100);
      stages[s.stage].count += 1;
      stages[s.stage].totalMillimes += s.montantEstimeMillimes;
      stages[s.stage].weightedMillimes += w;

      if (s.stage !== "A_CONTACTER" && s.stage !== "PERDU_REPORTE") {
        pipelineWeightedMillimes += w;
      }
      if (s.stage === "SIGNE") {
        signedArrMillimes += s.montantEstimeMillimes;
      }
      if (waves[s.vague]) {
        waves[s.vague].total += 1;
        if (s.stage !== "A_CONTACTER") waves[s.vague].contacted += 1;
        if (s.stage === "SIGNE") waves[s.vague].signed += 1;
      }
      if (s.prochainRappel && s.prochainRappel <= now && s.stage !== "SIGNE") {
        recallsDue += 1;
      }
    }

    // Finance KPIs (Factures only for CA, Devis for pipeline)
    let caFactureHt = 0;
    let caFactureTtc = 0;
    let totalEncaisse = 0;
    let devisEnCours = 0;
    for (const inv of invoices) {
      if (inv.type === "FACTURE" && inv.statut !== "ANNULEE" && inv.statut !== "BROUILLON") {
        caFactureHt += inv.totalHtMillimes;
        caFactureTtc += inv.netAPayerMillimes;
        totalEncaisse += inv.montantPayeMillimes;
      } else if (inv.type === "AVOIR" && inv.statut !== "BROUILLON") {
        caFactureHt -= inv.totalHtMillimes;
        caFactureTtc -= inv.netAPayerMillimes;
      } else if (inv.type === "DEVIS" && inv.statut !== "ANNULEE") {
        devisEnCours += inv.totalTtcMillimes;
      }
    }

    // Formations MVP KPIs & status breakdown
    const mvpMods = formations.filter((f) => f.mvpPrioritaire);
    const mvpAvgPct = mvpMods.length
      ? Math.round(mvpMods.reduce((acc, m) => acc + m.progressionPct, 0) / mvpMods.length)
      : 0;
    const totalAvgPct = formations.length
      ? Math.round(formations.reduce((acc, m) => acc + m.progressionPct, 0) / formations.length)
      : 0;
    const formationsByStatus: Record<string, number> = {};
    for (const f of formations) {
      formationsByStatus[f.statut] = (formationsByStatus[f.statut] || 0) + 1;
    }

    // Mode Projet KPIs
    const appTasks = tasks.filter((t) => t.axe === "APP_EXISTANTE");
    const appAvgPct = appTasks.length
      ? Math.round(appTasks.reduce((acc, t) => acc + t.progressionPct, 0) / appTasks.length)
      : 0;
    const blockedTasks = tasks.filter(
      (t) => t.statut !== "FAIT" && Boolean(t.bloqueRaison && t.bloqueRaison.trim())
    ).length;

    return NextResponse.json({
      crm: {
        totalSchools: schools.length,
        waves,
        stages,
        pipelineWeightedMillimes,
        signedArrMillimes,
        recallsDue,
        withPlatform: schools.filter((s) => s.plateformeEleve === "Oui").length,
      },
      finance: {
        totalDocuments: invoices.length,
        caFactureHtMillimes: caFactureHt,
        caFactureTtcMillimes: caFactureTtc,
        totalEncaisseMillimes: totalEncaisse,
        impayesMillimes: Math.max(0, caFactureTtc - totalEncaisse),
        devisEnCoursMillimes: devisEnCours,
      },
      formations: {
        totalModules: formations.length,
        mvpModules: mvpMods.length,
        mvpAvgPct,
        totalAvgPct,
        publishedCount: formations.filter((f) => f.statut === "PUBLIE").length,
        byStatus: formationsByStatus,
      },
      project: {
        totalTasks: tasks.length,
        doneTasks: tasks.filter((t) => t.statut === "FAIT").length,
        p0Open: tasks.filter((t) => t.priorite === "P0" && t.statut !== "FAIT").length,
        blockedTasks,
        appAvgPct,
        upcomingTasks: tasks.filter((t) => t.statut !== "FAIT").slice(0, 6),
      },
      auditLogs,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    return NextResponse.json({ error: "Erreur chargement cockpit" }, { status: 500 });
  }
}
