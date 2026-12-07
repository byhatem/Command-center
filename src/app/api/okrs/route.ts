import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { FUNNEL_STAGES } from "@/lib/constants";

const STAGE_PROB_MAP: Record<string, number> = Object.fromEntries(
  FUNNEL_STAGES.map((s) => [s.id, s.prob])
);

const createKrInputSchema = z.object({
  titre: z.string().min(2),
  unite: z.string().default("TND"),
  valeurDepart: z.number().default(0),
  valeurActuelle: z.number().default(0),
  cible: z.number().positive(),
  autoMetric: z.string().default("MANUAL"),
  syncMode: z.enum(["CUMUL", "PERIODE"]).default("CUMUL"),
  responsable: z.string().default(""),
  notes: z.string().default(""),
});

const createObjectiveSchema = z.object({
  titre: z.string().min(2),
  description: z.string().default(""),
  categorie: z
    .enum(["CA_REVENUE", "CRM_VENTES", "CONTENU_CNP", "PRODUIT_TECH", "FINANCE"])
    .default("CA_REVENUE"),
  periodeType: z.enum(["MENSUEL", "TRIMESTRIEL", "ANNUEL"]).default("TRIMESTRIEL"),
  periode: z.string().min(2).default("Q2 2026"),
  responsable: z.string().default("Hatem"),
  statut: z
    .enum(["EN_BONNE_VOIE", "A_RISQUE", "EN_RETARD", "ATTEINT"])
    .default("EN_BONNE_VOIE"),
  dateDebut: z.string().nullable().optional(),
  dateFin: z.string().nullable().optional(),
  keyResults: z.array(createKrInputSchema).optional(),
});

function getCurrentQuarterWindow() {
  const now = new Date();
  const y = now.getFullYear();
  const q = Math.floor(now.getMonth() / 3);
  const start = new Date(y, q * 3, 1);
  const end = new Date(y, q * 3 + 3, 0, 23, 59, 59);
  return { label: `Q${q + 1} ${y}`, start, end };
}

function getCurrentMonthWindow() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0, 23, 59, 59);
  const label = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return { label: label.charAt(0).toUpperCase() + label.slice(1), start, end };
}

async function seedDefaultOkrsIfEmpty() {
  const count = await prisma.businessObjective.count();
  if (count > 0) return;

  const qtr = getCurrentQuarterWindow();
  const mth = getCurrentMonthWindow();

  await prisma.businessObjective.create({
    data: {
      titre: `Atteindre l'objectif CA & Signatures B2B (${qtr.label})`,
      description:
        "Piloter la conversion des écoles privées Vague 1 en contrats annuels ou Packs Pilote Examens avec suivi direct du CA facturé et encaissé.",
      categorie: "CA_REVENUE",
      periodeType: "TRIMESTRIEL",
      periode: qtr.label,
      responsable: "Hatem",
      statut: "EN_BONNE_VOIE",
      dateDebut: qtr.start,
      dateFin: qtr.end,
      keyResults: {
        create: [
          {
            titre: "Chiffre d'affaires facturé TTC",
            unite: "TND",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 60000,
            autoMetric: "CA_FACTURE_TND",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
          {
            titre: "Chiffre d'affaires réellement encaissé",
            unite: "TND",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 40000,
            autoMetric: "CA_ENCAISSE_TND",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
          {
            titre: "Nombre d'écoles privées signées",
            unite: "ECOLES",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 12,
            autoMetric: "ECOLES_SIGNEES",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
        ],
      },
    },
  });

  await prisma.businessObjective.create({
    data: {
      titre: `Sprint Commercial & Démos Directions (${mth.label})`,
      description:
        "Accélérer la cadence de démonstrations auprès des fondateurs/directeurs et maximiser les devis envoyés ce mois-ci.",
      categorie: "CRM_VENTES",
      periodeType: "MENSUEL",
      periode: mth.label,
      responsable: "Hatem",
      statut: "EN_BONNE_VOIE",
      dateDebut: mth.start,
      dateFin: mth.end,
      keyResults: {
        create: [
          {
            titre: "Démos planifiées & réalisées",
            unite: "DEMOS",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 18,
            autoMetric: "DEMOS_PLANIFIEES",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
          {
            titre: "Devis & Packs Pilote actifs envoyés",
            unite: "UNITES",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 10,
            autoMetric: "DEVIS_ACTIFS",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
          {
            titre: "Pipeline CRM B2B pondéré",
            unite: "TND",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 180000,
            autoMetric: "PIPELINE_B2B_TND",
            syncMode: "CUMUL",
            responsable: "Hatem",
          },
        ],
      },
    },
  });

  await prisma.businessObjective.create({
    data: {
      titre: `Déployer le catalogue MVP Cours CNP & Roadmap App (${qtr.label})`,
      description:
        "Finaliser la production des modules prioritaires 6ème / 9ème / Bac et clôturer les jalons critiques de la roadmap produit.",
      categorie: "CONTENU_CNP",
      periodeType: "TRIMESTRIEL",
      periode: qtr.label,
      responsable: "Équipe Pédago & Tech",
      statut: "EN_BONNE_VOIE",
      dateDebut: qtr.start,
      dateFin: qtr.end,
      keyResults: {
        create: [
          {
            titre: "Modules officiels CNP publiés",
            unite: "MODULES",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 20,
            autoMetric: "MODULES_CNP_PUBLIES",
            syncMode: "CUMUL",
            responsable: "Équipe Pédago",
          },
          {
            titre: "Tâches Roadmap Produit terminées",
            unite: "TACHES",
            valeurDepart: 0,
            valeurActuelle: 0,
            cible: 25,
            autoMetric: "TACHES_ROADMAP_FAITES",
            syncMode: "CUMUL",
            responsable: "Tech",
          },
        ],
      },
    },
  });
}

function inDateRange(d: Date | null | undefined, start?: Date | null, end?: Date | null): boolean {
  if (!d) return false;
  const ts = d.getTime();
  if (start && ts < start.getTime()) return false;
  if (end && ts > end.getTime()) return false;
  return true;
}

export async function GET(req: Request) {
  try {
    await requireUser();
    await seedDefaultOkrsIfEmpty();

    const { searchParams } = new URL(req.url);
    const periodeType = searchParams.get("periodeType") || "";
    const categorie = searchParams.get("categorie") || "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (periodeType) where.periodeType = periodeType;
    if (categorie) where.categorie = categorie;

    const [objectives, schools, invoices, payments, formations, tasks] = await Promise.all([
      prisma.businessObjective.findMany({
        where,
        orderBy: [{ periodeType: "asc" }, { createdAt: "desc" }],
        include: { keyResults: { orderBy: { createdAt: "asc" } } },
      }),
      prisma.school.findMany({
        select: { id: true, stage: true, montantEstimeMillimes: true, updatedAt: true },
      }),
      prisma.invoice.findMany({
        select: {
          id: true,
          type: true,
          statut: true,
          netAPayerMillimes: true,
          montantPayeMillimes: true,
          dateEmission: true,
        },
      }),
      prisma.invoicePayment.findMany({
        where: { statut: "ENCAISSE" },
        select: { montantMillimes: true, datePaiement: true },
      }),
      prisma.formationModule.findMany({
        select: { statut: true, updatedAt: true },
      }),
      prisma.projectTask.findMany({
        select: { statut: true, updatedAt: true },
      }),
    ]);

    const computeMetric = (
      metric: string,
      syncMode: string,
      start?: Date | null,
      end?: Date | null
    ): number => {
      const useRange = syncMode === "PERIODE" && Boolean(start || end);
      switch (metric) {
        case "CA_FACTURE_TND": {
          const sum = invoices
            .filter(
              (i) =>
                i.type === "FACTURE" &&
                i.statut !== "ANNULEE" &&
                (!useRange || inDateRange(i.dateEmission, start, end))
            )
            .reduce((acc, i) => acc + i.netAPayerMillimes, 0);
          return Math.round(sum / 1000);
        }
        case "CA_ENCAISSE_TND": {
          if (payments.length > 0) {
            const sum = payments
              .filter((p) => !useRange || inDateRange(p.datePaiement, start, end))
              .reduce((acc, p) => acc + p.montantMillimes, 0);
            return Math.round(sum / 1000);
          }
          const sum = invoices
            .filter(
              (i) =>
                i.type === "FACTURE" &&
                i.statut !== "ANNULEE" &&
                (!useRange || inDateRange(i.dateEmission, start, end))
            )
            .reduce((acc, i) => acc + i.montantPayeMillimes, 0);
          return Math.round(sum / 1000);
        }
        case "PIPELINE_B2B_TND": {
          const weighted = schools.reduce((acc, s) => {
            const prob = STAGE_PROB_MAP[s.stage] ?? 0;
            return acc + (s.montantEstimeMillimes * prob) / 100;
          }, 0);
          return Math.round(weighted / 1000);
        }
        case "ECOLES_SIGNEES": {
          return schools.filter(
            (s) => s.stage === "SIGNE" && (!useRange || inDateRange(s.updatedAt, start, end))
          ).length;
        }
        case "DEMOS_PLANIFIEES": {
          const demoStages = new Set([
            "DEMO_PLANIFIEE",
            "DEMO_REALISEE",
            "DEVIS_PILOTE",
            "NEGOCIATION",
            "SIGNE",
          ]);
          return schools.filter(
            (s) => demoStages.has(s.stage) && (!useRange || inDateRange(s.updatedAt, start, end))
          ).length;
        }
        case "DEVIS_ACTIFS": {
          return invoices.filter(
            (i) =>
              (i.type === "DEVIS" || i.type === "BC") &&
              i.statut !== "REFUSEE" &&
              i.statut !== "ANNULEE" &&
              (!useRange || inDateRange(i.dateEmission, start, end))
          ).length;
        }
        case "MODULES_CNP_PUBLIES": {
          return formations.filter(
            (f) => f.statut === "PUBLIE" && (!useRange || inDateRange(f.updatedAt, start, end))
          ).length;
        }
        case "TACHES_ROADMAP_FAITES": {
          return tasks.filter(
            (t) => t.statut === "FAIT" && (!useRange || inDateRange(t.updatedAt, start, end))
          ).length;
        }
        default:
          return 0;
      }
    };

    const nowMs = Date.now();

    const enriched = objectives.map((obj) => {
      const startMs = obj.dateDebut ? obj.dateDebut.getTime() : null;
      const endMs = obj.dateFin ? obj.dateFin.getTime() : null;
      let timeElapsedPct = 0;
      let daysRemaining: number | null = null;

      if (startMs && endMs && endMs > startMs) {
        timeElapsedPct = Math.round(
          Math.min(100, Math.max(0, ((nowMs - startMs) / (endMs - startMs)) * 100))
        );
        daysRemaining = Math.ceil((endMs - nowMs) / 86_400_000);
      } else if (endMs) {
        daysRemaining = Math.ceil((endMs - nowMs) / 86_400_000);
      }

      const weeksRemaining = daysRemaining !== null && daysRemaining > 0 ? Math.max(1, daysRemaining / 7) : null;

      const keyResults = obj.keyResults.map((kr) => {
        const isAutoSynced = kr.autoMetric !== "MANUAL";
        const computedValue = isAutoSynced
          ? computeMetric(kr.autoMetric, kr.syncMode, obj.dateDebut, obj.dateFin)
          : kr.valeurActuelle;

        const span = kr.cible - kr.valeurDepart;
        const rawPct =
          span > 0
            ? Math.round(((computedValue - kr.valeurDepart) / span) * 100)
            : computedValue >= kr.cible
            ? 100
            : 0;
        const progressPct = Math.max(0, Math.min(100, rawPct));
        const gapToTarget = Math.max(0, kr.cible - computedValue);
        const weeklyPaceNeeded =
          weeksRemaining && gapToTarget > 0
            ? Math.ceil((gapToTarget / weeksRemaining) * 10) / 10
            : 0;

        return {
          ...kr,
          isAutoSynced,
          computedValue,
          rawPct,
          progressPct,
          gapToTarget,
          weeklyPaceNeeded,
        };
      });

      const progressPct = keyResults.length
        ? Math.round(keyResults.reduce((s, k) => s + k.progressPct, 0) / keyResults.length)
        : 0;

      let pacingHealth: "ATTEINT" | "EN_AVANCE" | "DANS_LE_RYTHME" | "A_RISQUE" | "EN_RETARD" =
        "DANS_LE_RYTHME";
      if (progressPct >= 100 || obj.statut === "ATTEINT") {
        pacingHealth = "ATTEINT";
      } else if (startMs && endMs) {
        const delta = progressPct - timeElapsedPct;
        if (delta >= 10) pacingHealth = "EN_AVANCE";
        else if (delta >= -12) pacingHealth = "DANS_LE_RYTHME";
        else if (delta >= -30) pacingHealth = "A_RISQUE";
        else pacingHealth = "EN_RETARD";
      } else {
        pacingHealth =
          obj.statut === "EN_RETARD"
            ? "EN_RETARD"
            : obj.statut === "A_RISQUE"
            ? "A_RISQUE"
            : "DANS_LE_RYTHME";
      }

      return {
        ...obj,
        progressPct,
        timeElapsedPct,
        daysRemaining,
        pacingHealth,
        keyResults,
      };
    });

    const liveSnapshot = {
      caFactureTnd: computeMetric("CA_FACTURE_TND", "CUMUL"),
      caEncaisseTnd: computeMetric("CA_ENCAISSE_TND", "CUMUL"),
      pipelinePondereTnd: computeMetric("PIPELINE_B2B_TND", "CUMUL"),
      ecolesSignees: computeMetric("ECOLES_SIGNEES", "CUMUL"),
      demosCount: computeMetric("DEMOS_PLANIFIEES", "CUMUL"),
      devisActifsCount: computeMetric("DEVIS_ACTIFS", "CUMUL"),
      modulesPublies: computeMetric("MODULES_CNP_PUBLIES", "CUMUL"),
      tachesFaites: computeMetric("TACHES_ROADMAP_FAITES", "CUMUL"),
    };

    const avgProgress = enriched.length
      ? Math.round(enriched.reduce((s, o) => s + o.progressPct, 0) / enriched.length)
      : 0;

    return NextResponse.json({
      items: enriched,
      summary: {
        totalObjectives: enriched.length,
        avgProgress,
        achievedCount: enriched.filter((o) => o.pacingHealth === "ATTEINT").length,
        onTrackCount: enriched.filter(
          (o) => o.pacingHealth === "EN_AVANCE" || o.pacingHealth === "DANS_LE_RYTHME"
        ).length,
        atRiskCount: enriched.filter(
          (o) => o.pacingHealth === "A_RISQUE" || o.pacingHealth === "EN_RETARD"
        ).length,
        liveSnapshot,
      },
    });
  } catch (err) {
    console.error("GET /api/okrs error:", err);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = createObjectiveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Données invalides", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { keyResults, dateDebut, dateFin, ...rest } = parsed.data;
    const created = await prisma.businessObjective.create({
      data: {
        ...rest,
        dateDebut: dateDebut ? new Date(dateDebut) : null,
        dateFin: dateFin ? new Date(dateFin) : null,
        ...(keyResults && keyResults.length > 0
          ? {
              keyResults: {
                create: keyResults,
              },
            }
          : {}),
      },
      include: { keyResults: true },
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE_OBJECTIVE",
      entityType: "BusinessObjective",
      entityId: created.id,
      details: { titre: created.titre, periode: created.periode },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/okrs error:", err);
    return NextResponse.json({ error: "Erreur création objectif OKR" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "ID manquant" }, { status: 400 });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (body.titre !== undefined) data.titre = String(body.titre);
    if (body.description !== undefined) data.description = String(body.description);
    if (body.categorie !== undefined) data.categorie = String(body.categorie);
    if (body.periodeType !== undefined) data.periodeType = String(body.periodeType);
    if (body.periode !== undefined) data.periode = String(body.periode);
    if (body.responsable !== undefined) data.responsable = String(body.responsable);
    if (body.statut !== undefined) data.statut = String(body.statut);
    if (body.dateDebut !== undefined) data.dateDebut = body.dateDebut ? new Date(body.dateDebut) : null;
    if (body.dateFin !== undefined) data.dateFin = body.dateFin ? new Date(body.dateFin) : null;

    const updated = await prisma.businessObjective.update({
      where: { id },
      data,
      include: { keyResults: true },
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE_OBJECTIVE",
      entityType: "BusinessObjective",
      entityId: id,
      details: data,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/okrs error:", err);
    return NextResponse.json({ error: "Erreur mise à jour objectif" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID manquant" }, { status: 400 });

    await prisma.businessObjective.delete({ where: { id } });
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE_OBJECTIVE",
      entityType: "BusinessObjective",
      entityId: id,
      details: {},
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Suppression impossible" }, { status: 500 });
  }
}
