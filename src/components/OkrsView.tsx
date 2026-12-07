"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Target,
  Plus,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
  Zap,
  Calendar,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  Sparkles,
  Flag,
} from "lucide-react";
import {
  OKR_AUTO_METRICS,
  OKR_CATEGORIES,
  OKR_PERIOD_TYPES,
  OKR_STATUSES,
} from "@/lib/constants";
import { MondayStatusSelect, OwnerAvatar } from "./WorkOsUi";

interface KeyResultItem {
  id: string;
  objectiveId: string;
  titre: string;
  unite: string;
  valeurDepart: number;
  valeurActuelle: number;
  cible: number;
  autoMetric: string;
  syncMode: "CUMUL" | "PERIODE";
  responsable: string;
  notes: string;
  isAutoSynced: boolean;
  computedValue: number;
  rawPct: number;
  progressPct: number;
  gapToTarget: number;
  weeklyPaceNeeded: number;
}

interface ObjectiveItem {
  id: string;
  titre: string;
  description: string;
  categorie: string;
  periodeType: "MENSUEL" | "TRIMESTRIEL" | "ANNUEL";
  periode: string;
  responsable: string;
  statut: string;
  dateDebut?: string | null;
  dateFin?: string | null;
  progressPct: number;
  timeElapsedPct: number;
  daysRemaining: number | null;
  pacingHealth: "ATTEINT" | "EN_AVANCE" | "DANS_LE_RYTHME" | "A_RISQUE" | "EN_RETARD";
  keyResults: KeyResultItem[];
}

interface OkrSummary {
  totalObjectives: number;
  avgProgress: number;
  achievedCount: number;
  onTrackCount: number;
  atRiskCount: number;
  liveSnapshot: {
    caFactureTnd: number;
    caEncaisseTnd: number;
    pipelinePondereTnd: number;
    ecolesSignees: number;
    demosCount: number;
    devisActifsCount: number;
    modulesPublies: number;
    tachesFaites: number;
  };
}

interface DraftKr {
  titre: string;
  unite: string;
  cible: number;
  autoMetric: string;
  syncMode: "CUMUL" | "PERIODE";
}

function fmtVal(val: number, unite: string): string {
  const n = Math.round(val * 10) / 10;
  const formatted = n.toLocaleString("fr-FR");
  if (unite === "TND") return `${formatted} TND`;
  if (unite === "%") return `${formatted}%`;
  if (unite === "ECOLES") return `${formatted} école${n > 1 ? "s" : ""}`;
  if (unite === "DEMOS") return `${formatted} démo${n > 1 ? "s" : ""}`;
  if (unite === "MODULES") return `${formatted} module${n > 1 ? "s" : ""}`;
  if (unite === "TACHES") return `${formatted} tâche${n > 1 ? "s" : ""}`;
  return formatted;
}

function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

const HEALTH_BADGE: Record<
  ObjectiveItem["pacingHealth"],
  { label: string; bg: string; text: string; hex: string }
> = {
  ATTEINT: {
    label: "Objectif atteint ✓",
    bg: "bg-[#6161FF]/15 border-[#6161FF]/30",
    text: "text-[#6161FF] dark:text-[#A5A6FF]",
    hex: "#6161FF",
  },
  EN_AVANCE: {
    label: "En avance sur le rythme",
    bg: "bg-[#00C875]/15 border-[#00C875]/30",
    text: "text-[#008A50] dark:text-[#00E085]",
    hex: "#00C875",
  },
  DANS_LE_RYTHME: {
    label: "Dans le rythme",
    bg: "bg-[#579BFC]/15 border-[#579BFC]/30",
    text: "text-[#1E6CE0] dark:text-[#7BB4FF]",
    hex: "#579BFC",
  },
  A_RISQUE: {
    label: "À risque · Accélérer",
    bg: "bg-[#FDAB3D]/15 border-[#FDAB3D]/35",
    text: "text-[#9A5B00] dark:text-[#FDAB3D]",
    hex: "#FDAB3D",
  },
  EN_RETARD: {
    label: "En retard · Action urgente",
    bg: "bg-[#E2445C]/15 border-[#E2445C]/35",
    text: "text-[#C92A42] dark:text-[#FF6B81]",
    hex: "#E2445C",
  },
};

export default function OkrsView({
  onJumpTab,
}: {
  onJumpTab?: (tab: "crm" | "billing" | "cms" | "project") => void;
}) {
  const [items, setItems] = useState<ObjectiveItem[]>([]);
  const [summary, setSummary] = useState<OkrSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [toast, setToast] = useState("");

  // Create / Edit Objective Modal
  const [showObjModal, setShowObjModal] = useState(false);
  const [editingObjId, setEditingObjId] = useState<string | null>(null);
  const [oTitre, setOTitre] = useState("");
  const [oDesc, setODesc] = useState("");
  const [oCat, setOCat] = useState("CA_REVENUE");
  const [oPeriodType, setOPeriodType] = useState<"MENSUEL" | "TRIMESTRIEL" | "ANNUEL">("TRIMESTRIEL");
  const [oPeriode, setOPeriode] = useState("Q2 2026");
  const [oResp, setOResp] = useState("Hatem");
  const [oStart, setOStart] = useState("");
  const [oEnd, setOEnd] = useState("");
  const [draftKrs, setDraftKrs] = useState<DraftKr[]>([]);

  // Add / Edit / Check-in Key Result Modal
  const [krModalObj, setKrModalObj] = useState<ObjectiveItem | null>(null);
  const [editingKr, setEditingKr] = useState<KeyResultItem | null>(null);
  const [krTitre, setKrTitre] = useState("");
  const [krUnite, setKrUnite] = useState("TND");
  const [krCible, setKrCible] = useState(50000);
  const [krDepart, setKrDepart] = useState(0);
  const [krActuel, setKrActuel] = useState(0);
  const [krAuto, setKrAuto] = useState("CA_FACTURE_TND");
  const [krSyncMode, setKrSyncMode] = useState<"CUMUL" | "PERIODE">("CUMUL");
  const [krResp, setKrResp] = useState("Hatem");
  const [krNotes, setKrNotes] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2800);
  };

  const loadOkrs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (periodFilter) params.set("periodeType", periodFilter);
    if (catFilter) params.set("categorie", catFilter);
    const res = await fetch(`/api/okrs?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
      setSummary(d.summary || null);
    }
    setLoading(false);
  }, [periodFilter, catFilter]);

  useEffect(() => {
    loadOkrs();
  }, [loadOkrs]);

  function openNewObjective(template?: "CA_MENSUEL" | "CA_TRIMESTRIEL" | "ECOLES") {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const q = Math.floor(m / 3);
    const monthStart = new Date(y, m, 1).toISOString().slice(0, 10);
    const monthEnd = new Date(y, m + 1, 0).toISOString().slice(0, 10);
    const qStart = new Date(y, q * 3, 1).toISOString().slice(0, 10);
    const qEnd = new Date(y, q * 3 + 3, 0).toISOString().slice(0, 10);
    const mLabel = now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const monthTitle = mLabel.charAt(0).toUpperCase() + mLabel.slice(1);

    setEditingObjId(null);
    setOResp("Hatem");

    if (template === "CA_MENSUEL") {
      setOTitre(`Objectif Chiffre d'Affaires — ${monthTitle}`);
      setODesc("Pilotage mensuel des facturations TTC, encaissements bancaires et nouveaux devis signés.");
      setOCat("CA_REVENUE");
      setOPeriodType("MENSUEL");
      setOPeriode(monthTitle);
      setOStart(monthStart);
      setOEnd(monthEnd);
      setDraftKrs([
        { titre: "CA Facturé TTC du mois", unite: "TND", cible: 25000, autoMetric: "CA_FACTURE_TND", syncMode: "PERIODE" },
        { titre: "CA Encaissé en banque", unite: "TND", cible: 18000, autoMetric: "CA_ENCAISSE_TND", syncMode: "PERIODE" },
        { titre: "Nouvelles écoles signées", unite: "ECOLES", cible: 4, autoMetric: "ECOLES_SIGNEES", syncMode: "PERIODE" },
      ]);
    } else if (template === "ECOLES") {
      setOTitre(`Acquisition & Signature Écoles Privées — Q${q + 1} ${y}`);
      setODesc("Convertir les établissements Vague 1 en clients actifs EDUGO via démos ciblées et Packs Pilote.");
      setOCat("CRM_VENTES");
      setOPeriodType("TRIMESTRIEL");
      setOPeriode(`Q${q + 1} ${y}`);
      setOStart(qStart);
      setOEnd(qEnd);
      setDraftKrs([
        { titre: "Écoles privées signées (total actif)", unite: "ECOLES", cible: 15, autoMetric: "ECOLES_SIGNEES", syncMode: "CUMUL" },
        { titre: "Démos directions planifiées / réalisées", unite: "DEMOS", cible: 30, autoMetric: "DEMOS_PLANIFIEES", syncMode: "CUMUL" },
        { titre: "Devis / Packs Pilote envoyés", unite: "UNITES", cible: 18, autoMetric: "DEVIS_ACTIFS", syncMode: "CUMUL" },
      ]);
    } else {
      setOTitre(`Croissance CA & Rentabilité — Q${q + 1} ${y}`);
      setODesc("Objectif trimestriel de chiffre d'affaires facturé, encaissé et pipeline B2B qualifié.");
      setOCat("CA_REVENUE");
      setOPeriodType("TRIMESTRIEL");
      setOPeriode(`Q${q + 1} ${y}`);
      setOStart(qStart);
      setOEnd(qEnd);
      setDraftKrs([
        { titre: "Chiffre d'affaires facturé TTC", unite: "TND", cible: 75000, autoMetric: "CA_FACTURE_TND", syncMode: "CUMUL" },
        { titre: "Chiffre d'affaires encaissé", unite: "TND", cible: 50000, autoMetric: "CA_ENCAISSE_TND", syncMode: "CUMUL" },
      ]);
    }
    setShowObjModal(true);
  }

  function openEditObjective(obj: ObjectiveItem) {
    setEditingObjId(obj.id);
    setOTitre(obj.titre);
    setODesc(obj.description || "");
    setOCat(obj.categorie);
    setOPeriodType(obj.periodeType);
    setOPeriode(obj.periode);
    setOResp(obj.responsable || "Hatem");
    setOStart(toDateInput(obj.dateDebut));
    setOEnd(toDateInput(obj.dateFin));
    setDraftKrs([]);
    setShowObjModal(true);
  }

  async function saveObjective(e: React.FormEvent) {
    e.preventDefault();
    if (!oTitre.trim()) return;
    if (editingObjId) {
      const res = await fetch("/api/okrs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingObjId,
          titre: oTitre,
          description: oDesc,
          categorie: oCat,
          periodeType: oPeriodType,
          periode: oPeriode,
          responsable: oResp,
          dateDebut: oStart || null,
          dateFin: oEnd || null,
        }),
      });
      if (res.ok) {
        notify("Objectif OKR mis à jour ✓");
        setShowObjModal(false);
        loadOkrs();
      }
    } else {
      const res = await fetch("/api/okrs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: oTitre,
          description: oDesc,
          categorie: oCat,
          periodeType: oPeriodType,
          periode: oPeriode,
          responsable: oResp,
          dateDebut: oStart || null,
          dateFin: oEnd || null,
          keyResults: draftKrs
            .filter((k) => k.titre.trim() && Number(k.cible) > 0)
            .map((k) => ({
              titre: k.titre.trim(),
              unite: k.unite,
              cible: Number(k.cible),
              valeurDepart: 0,
              valeurActuelle: 0,
              autoMetric: k.autoMetric,
              syncMode: k.syncMode,
              responsable: oResp,
            })),
        }),
      });
      if (res.ok) {
        notify("Nouvel Objectif OKR créé !");
        setShowObjModal(false);
        loadOkrs();
      }
    }
  }

  async function deleteObjective(id: string) {
    if (!confirm("Supprimer cet objectif OKR et tous ses Key Results ?")) return;
    await fetch(`/api/okrs?id=${id}`, { method: "DELETE" });
    notify("Objectif supprimé.");
    loadOkrs();
  }

  async function updateObjectiveStatus(id: string, statut: string) {
    setItems((prev) => prev.map((o) => (o.id === id ? { ...o, statut } : o)));
    await fetch("/api/okrs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, statut }),
    });
    loadOkrs();
  }

  function openAddKr(obj: ObjectiveItem) {
    setKrModalObj(obj);
    setEditingKr(null);
    setKrTitre("");
    setKrAuto("CA_FACTURE_TND");
    setKrUnite("TND");
    setKrCible(30000);
    setKrDepart(0);
    setKrActuel(0);
    setKrSyncMode("CUMUL");
    setKrResp(obj.responsable || "Hatem");
    setKrNotes("");
  }

  function openEditKr(obj: ObjectiveItem, kr: KeyResultItem) {
    setKrModalObj(obj);
    setEditingKr(kr);
    setKrTitre(kr.titre);
    setKrAuto(kr.autoMetric);
    setKrUnite(kr.unite);
    setKrCible(kr.cible);
    setKrDepart(kr.valeurDepart);
    setKrActuel(kr.computedValue);
    setKrSyncMode(kr.syncMode || "CUMUL");
    setKrResp(kr.responsable || obj.responsable || "Hatem");
    setKrNotes(kr.notes || "");
  }

  async function saveKeyResult(e: React.FormEvent) {
    e.preventDefault();
    if (!krModalObj || !krTitre.trim()) return;

    if (editingKr) {
      const res = await fetch("/api/okrs/key-results", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingKr.id,
          titre: krTitre,
          unite: krUnite,
          cible: Number(krCible),
          valeurDepart: Number(krDepart),
          valeurActuelle: Number(krActuel),
          autoMetric: krAuto,
          syncMode: krSyncMode,
          responsable: krResp,
          notes: krNotes,
        }),
      });
      if (res.ok) {
        notify("Key Result mis à jour ✓");
        setKrModalObj(null);
        setEditingKr(null);
        loadOkrs();
      }
    } else {
      const res = await fetch("/api/okrs/key-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          objectiveId: krModalObj.id,
          titre: krTitre,
          unite: krUnite,
          cible: Number(krCible),
          valeurDepart: Number(krDepart),
          valeurActuelle: Number(krActuel),
          autoMetric: krAuto,
          syncMode: krSyncMode,
          responsable: krResp,
          notes: krNotes,
        }),
      });
      if (res.ok) {
        notify("Key Result ajouté !");
        setKrModalObj(null);
        loadOkrs();
      }
    }
  }

  async function deleteKeyResult(id: string) {
    if (!confirm("Supprimer ce Key Result ?")) return;
    await fetch(`/api/okrs/key-results?id=${id}`, { method: "DELETE" });
    notify("Key Result supprimé.");
    loadOkrs();
  }

  // Aggregate Revenue & Schools Targets from active KRs for Executive Steering Cards
  const executiveTargets = useMemo(() => {
    const allKrs = items.flatMap((o) => o.keyResults);
    const caKrs = allKrs.filter((k) => k.autoMetric === "CA_FACTURE_TND" || (k.unite === "TND" && k.autoMetric !== "PIPELINE_B2B_TND" && k.autoMetric !== "CA_ENCAISSE_TND"));
    const primaryCa = caKrs[0];
    const schoolKrs = allKrs.filter((k) => k.autoMetric === "ECOLES_SIGNEES" || k.unite === "ECOLES");
    const primarySchools = schoolKrs[0];
    return { primaryCa, primarySchools };
  }, [items]);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-3 rounded-xl bg-[#111217] text-white text-sm font-bold shadow-2xl flex items-center gap-2 border border-[#6161FF]/50">
          <CheckCircle2 className="w-4 h-4 text-[#00C875]" /> {toast}
        </div>
      )}

      {/* ==================== EXECUTIVE STEERING KPI CARDS ==================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B4E69] dark:text-[#A1A6B8]">
              Score OKR Global
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#6161FF]/15 text-[#6161FF] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-display font-extrabold font-mono text-[#111827] dark:text-white">
            {summary?.avgProgress ?? 0}%
          </div>
          <div className="h-2 rounded-full bg-[#ECEFF8] dark:bg-[#1F212B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#6161FF] transition-all duration-500"
              style={{ width: `${summary?.avgProgress ?? 0}%` }}
            />
          </div>
          <div className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
            {summary?.totalObjectives ?? 0} objectif(s) piloté(s) · {summary?.achievedCount ?? 0} atteint(s)
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B4E69] dark:text-[#A1A6B8]">
              Cible CA Facturé (Live)
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#00C875]/15 text-[#00C875] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-display font-extrabold font-mono text-[#00995A] dark:text-[#00E085]">
            {(summary?.liveSnapshot.caFactureTnd ?? 0).toLocaleString("fr-FR")} TND
          </div>
          <div className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB]">
            {executiveTargets.primaryCa ? (
              <>
                Cible :{" "}
                <span className="font-mono">{executiveTargets.primaryCa.cible.toLocaleString("fr-FR")} TND</span> (
                {executiveTargets.primaryCa.progressPct}%)
              </>
            ) : (
              <>Encaissé : {(summary?.liveSnapshot.caEncaisseTnd ?? 0).toLocaleString("fr-FR")} TND</>
            )}
          </div>
          <div className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
            Encaissé : {(summary?.liveSnapshot.caEncaisseTnd ?? 0).toLocaleString("fr-FR")} TND · Pipe :{" "}
            {(summary?.liveSnapshot.pipelinePondereTnd ?? 0).toLocaleString("fr-FR")} TND
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B4E69] dark:text-[#A1A6B8]">
              Écoles Signées (Live)
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#A25DDC]/15 text-[#A25DDC] flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-display font-extrabold font-mono text-[#111827] dark:text-white">
            {summary?.liveSnapshot.ecolesSignees ?? 0}
            {executiveTargets.primarySchools && (
              <span className="text-lg font-bold text-[#676879] dark:text-[#9699A6]">
                {" "}
                / {executiveTargets.primarySchools.cible}
              </span>
            )}
          </div>
          <div className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB]">
            {summary?.liveSnapshot.demosCount ?? 0} démo(s) · {summary?.liveSnapshot.devisActifsCount ?? 0} devis actif(s)
          </div>
          {onJumpTab && (
            <button
              onClick={() => onJumpTab("crm")}
              className="text-xs font-bold text-[#6161FF] hover:underline inline-flex items-center gap-1"
            >
              Accélérer le tunnel CRM <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4B4E69] dark:text-[#A1A6B8]">
              Santé &amp; Rythme (Pacing)
            </span>
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                (summary?.atRiskCount ?? 0) > 0
                  ? "bg-[#E2445C]/15 text-[#E2445C]"
                  : "bg-[#00C875]/15 text-[#00C875]"
              }`}
            >
              {(summary?.atRiskCount ?? 0) > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </span>
          </div>
          <div className="flex items-baseline gap-3">
            <div>
              <span className="text-2xl font-display font-extrabold font-mono text-[#00995A] dark:text-[#00E085]">
                {(summary?.onTrackCount ?? 0) + (summary?.achievedCount ?? 0)}
              </span>
              <span className="text-xs font-bold text-[#4B5563] dark:text-[#9CA3AF] ml-1">OK</span>
            </div>
            <div className="h-5 w-px bg-[#E6E9EF] dark:bg-[#23252F]" />
            <div>
              <span className="text-2xl font-display font-extrabold font-mono text-[#E2445C]">
                {summary?.atRiskCount ?? 0}
              </span>
              <span className="text-xs font-bold text-[#4B5563] dark:text-[#9CA3AF] ml-1">À risque</span>
            </div>
          </div>
          <div className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
            Comparaison automatique : % atteint vs temps écoulé sur la période.
          </div>
        </div>
      </div>

      {/* ==================== TOOLBAR: FILTERS + 1-CLICK TEMPLATES ==================== */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPeriodFilter("")}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition ${
                periodFilter === ""
                  ? "bg-[#6161FF] text-white border-[#6161FF]"
                  : "bg-[#F6F7FB] dark:bg-[#17181E] border-[#E6E9EF] dark:border-[#23252F] text-[#323338] dark:text-[#E5E7EB]"
              }`}
            >
              Toutes périodes
            </button>
            {OKR_PERIOD_TYPES.map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriodFilter(p.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition ${
                  periodFilter === p.id
                    ? "bg-[#6161FF] text-white border-[#6161FF]"
                    : "bg-[#F6F7FB] dark:bg-[#17181E] border-[#E6E9EF] dark:border-[#23252F] text-[#323338] dark:text-[#E5E7EB]"
                }`}
              >
                {p.label}
              </button>
            ))}

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[#E6E9EF] dark:border-[#23252F] bg-[#F6F7FB] dark:bg-[#17181E] text-[#323338] dark:text-white"
            >
              <option value="">Toutes catégories</option>
              {OKR_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadOkrs}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#23252F] hover:bg-[#F6F7FB] dark:hover:bg-white/5 text-xs font-bold inline-flex items-center gap-1.5 text-[#323338] dark:text-[#E5E7EB]"
              title="Resynchroniser les métriques CRM/Finance"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Sync Live
            </button>
            <button
              onClick={() => openNewObjective("CA_TRIMESTRIEL")}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nouvel Objectif OKR
            </button>
          </div>
        </div>

        {/* 1-Click Quick Templates */}
        <div className="pt-2.5 border-t border-[#E6E9EF] dark:border-[#23252F] flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[#4B4E69] dark:text-[#A1A6B8] inline-flex items-center gap-1.5 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-[#6161FF]" /> Modèles rapides :
          </span>
          <button
            onClick={() => openNewObjective("CA_MENSUEL")}
            className="px-3 py-1.5 rounded-lg bg-[#00C875]/12 hover:bg-[#00C875]/20 text-[#00854D] dark:text-[#00E085] text-xs font-bold border border-[#00C875]/25 transition"
          >
            + Objectif CA Mensuel (TND)
          </button>
          <button
            onClick={() => openNewObjective("CA_TRIMESTRIEL")}
            className="px-3 py-1.5 rounded-lg bg-[#6161FF]/12 hover:bg-[#6161FF]/20 text-[#4B4BE8] dark:text-[#A5A6FF] text-xs font-bold border border-[#6161FF]/25 transition"
          >
            + Objectif CA Trimestriel (TND)
          </button>
          <button
            onClick={() => openNewObjective("ECOLES")}
            className="px-3 py-1.5 rounded-lg bg-[#A25DDC]/12 hover:bg-[#A25DDC]/20 text-[#7A35B5] dark:text-[#D1A3FF] text-xs font-bold border border-[#A25DDC]/25 transition"
          >
            + Objectif Écoles à Signer
          </button>
        </div>
      </div>

      {/* ==================== OBJECTIVES & KEY RESULTS LIST ==================== */}
      {loading && items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] text-center text-sm font-semibold text-[#676879]">
          Synchronisation des objectifs et des données CRM/Finance...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] text-center space-y-3">
          <div className="text-base font-display font-bold text-[#111827] dark:text-white">
            Aucun objectif OKR pour ces filtres
          </div>
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            Créez un objectif de chiffre d&apos;affaires mensuel, trimestriel ou d&apos;acquisition écoles synchronisé automatiquement.
          </p>
          <button
            onClick={() => openNewObjective("CA_TRIMESTRIEL")}
            className="px-4 py-2.5 rounded-xl bg-[#6161FF] text-white text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Créer mon premier objectif
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {items.map((obj) => {
            const catMeta = OKR_CATEGORIES.find((c) => c.id === obj.categorie) || OKR_CATEGORIES[0];
            const health = HEALTH_BADGE[obj.pacingHealth];
            const ringR = 26;
            const ringCirc = 2 * Math.PI * ringR;
            const ringDash = (obj.progressPct / 100) * ringCirc;

            return (
              <div
                key={obj.id}
                style={{ borderLeftColor: catMeta.hex }}
                className="rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] border-l-[5px] shadow-card overflow-hidden"
              >
                {/* Objective Header */}
                <div className="p-5 bg-[#FAFBFE] dark:bg-[#15161D] border-b border-[#E6E9EF] dark:border-[#23252F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {/* SVG Progress Ring */}
                    <div className="relative w-16 h-16 shrink-0">
                      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                        <circle
                          cx="32"
                          cy="32"
                          r={ringR}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="6"
                          className="text-[#E6E9EF] dark:text-[#23252F]"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r={ringR}
                          fill="none"
                          stroke={catMeta.hex}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={`${ringDash} ${ringCirc}`}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center font-mono font-extrabold text-sm text-[#111827] dark:text-white">
                        {obj.progressPct}%
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          style={{ backgroundColor: `${catMeta.hex}20`, color: catMeta.hex }}
                          className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                        >
                          {catMeta.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ECEFF8] dark:bg-[#23252F] text-[#323338] dark:text-[#E5E7EB] text-xs font-bold inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {obj.periode} ({obj.periodeType.toLowerCase()})
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${health.bg} ${health.text}`}>
                          {health.label}
                        </span>
                      </div>

                      <h3 className="font-display font-extrabold text-lg sm:text-xl text-[#111827] dark:text-white leading-snug">
                        {obj.titre}
                      </h3>

                      {obj.description && (
                        <p className="text-sm text-[#4B5563] dark:text-[#A1A6B8] leading-relaxed max-w-3xl">
                          {obj.description}
                        </p>
                      )}

                      {/* Time Elapsed vs Progress Pacing Line */}
                      {(obj.dateDebut || obj.dateFin) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                          <span className="inline-flex items-center gap-1.5">
                            <OwnerAvatar name={obj.responsable} size="xs" />
                            <strong className="text-[#111827] dark:text-white">{obj.responsable || "Direction"}</strong>
                          </span>
                          <span>·</span>
                          <span>
                            Temps écoulé : <strong className="font-mono text-[#111827] dark:text-white">{obj.timeElapsedPct}%</strong>
                          </span>
                          {obj.daysRemaining !== null && (
                            <>
                              <span>·</span>
                              <span className={obj.daysRemaining < 10 ? "text-[#E2445C] font-bold" : ""}>
                                {obj.daysRemaining > 0
                                  ? `${obj.daysRemaining} jour(s) restant(s)`
                                  : "Période terminée"}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Header Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <MondayStatusSelect
                      compact
                      value={obj.statut}
                      options={OKR_STATUSES}
                      onChange={(val) => updateObjectiveStatus(obj.id, val)}
                    />
                    <button
                      onClick={() => openAddKr(obj)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#6161FF]/12 hover:bg-[#6161FF] text-[#6161FF] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Key Result
                    </button>
                    <button
                      onClick={() => openEditObjective(obj)}
                      className="min-h-[38px] p-2 rounded-xl border border-[#E6E9EF] dark:border-[#23252F] text-[#4B5563] dark:text-[#A1A6B8] hover:text-[#6161FF] hover:border-[#6161FF]"
                      title="Modifier l'objectif"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteObjective(obj.id)}
                      className="min-h-[38px] p-2 rounded-xl border border-[#E6E9EF] dark:border-[#23252F] text-[#4B5563] dark:text-[#A1A6B8] hover:text-[#E2445C] hover:border-[#E2445C]"
                      title="Supprimer l'objectif"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Key Results Rows */}
                <div className="divide-y divide-[#E6E9EF] dark:divide-[#23252F]">
                  {obj.keyResults.length === 0 ? (
                    <div className="p-5 text-sm text-[#4B5563] dark:text-[#9CA3AF] flex items-center justify-between">
                      <span>Aucun Key Result défini. Ajoutez un indicateur chiffré (CA TND, Écoles signées, Démos...).</span>
                      <button
                        onClick={() => openAddKr(obj)}
                        className="px-3 py-1.5 rounded-lg bg-[#6161FF] text-white text-xs font-bold"
                      >
                        + Ajouter KR
                      </button>
                    </div>
                  ) : (
                    obj.keyResults.map((kr) => {
                      const barColor =
                        kr.progressPct >= 100
                          ? "#00C875"
                          : kr.progressPct >= Math.max(0, obj.timeElapsedPct - 12)
                          ? "#6161FF"
                          : kr.progressPct >= Math.max(0, obj.timeElapsedPct - 30)
                          ? "#FDAB3D"
                          : "#E2445C";

                      return (
                        <div
                          key={kr.id}
                          onClick={() => openEditKr(obj, kr)}
                          className="p-4 sm:px-5 hover:bg-[#F6F7FB]/80 dark:hover:bg-white/[0.025] cursor-pointer transition grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center"
                        >
                          {/* KR Title & Sync Source */}
                          <div className="lg:col-span-5 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm sm:text-[15px] text-[#111827] dark:text-white">
                                {kr.titre}
                              </span>
                              {kr.isAutoSynced ? (
                                <span className="px-2 py-0.5 rounded-md bg-[#00C875]/15 text-[#00854D] dark:text-[#00E085] text-[11px] font-extrabold inline-flex items-center gap-1">
                                  <Zap className="w-3 h-3" /> Sync Live ({kr.syncMode === "PERIODE" ? "Période" : "Cumul"})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-[#ECEFF8] dark:bg-[#23252F] text-[#4B5563] dark:text-[#A1A6B8] text-[11px] font-bold">
                                  Check-in manuel
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                              {kr.gapToTarget > 0 ? (
                                <>
                                  Écart restant :{" "}
                                  <strong className="font-mono text-[#111827] dark:text-white">
                                    {fmtVal(kr.gapToTarget, kr.unite)}
                                  </strong>
                                  {kr.weeklyPaceNeeded > 0 && (
                                    <span>
                                      {" "}
                                      · Rythme requis :{" "}
                                      <strong className="font-mono text-[#6161FF] dark:text-[#A5A6FF]">
                                        {fmtVal(kr.weeklyPaceNeeded, kr.unite)} / sem.
                                      </strong>
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[#008A50] dark:text-[#00E085] font-bold">
                                  ✓ Cible atteinte ({kr.rawPct}%)
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Actual vs Target Progress Bar with Time Pacing Marker */}
                          <div className="lg:col-span-5 space-y-1.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-mono font-extrabold text-sm sm:text-base text-[#111827] dark:text-white">
                                {fmtVal(kr.computedValue, kr.unite)}
                                <span className="text-xs font-semibold text-[#676879] dark:text-[#9CA3AF] ml-1.5">
                                  / {fmtVal(kr.cible, kr.unite)}
                                </span>
                              </span>
                              <span
                                style={{ color: barColor }}
                                className="font-mono font-extrabold text-sm"
                              >
                                {kr.rawPct}%
                              </span>
                            </div>

                            <div className="relative h-3 rounded-full bg-[#ECEFF8] dark:bg-[#1E202B] overflow-visible">
                              <div
                                style={{ width: `${kr.progressPct}%`, backgroundColor: barColor }}
                                className="h-full rounded-full transition-all duration-500"
                              />
                              {obj.timeElapsedPct > 0 && obj.timeElapsedPct < 100 && (
                                <div
                                  style={{ left: `${obj.timeElapsedPct}%` }}
                                  title={`Temps écoulé : ${obj.timeElapsedPct}%`}
                                  className="absolute -top-1 -bottom-1 w-0.5 bg-[#111827] dark:bg-white rounded-full opacity-70"
                                />
                              )}
                            </div>
                          </div>

                          {/* KR Quick Action */}
                          <div
                            className="lg:col-span-2 flex items-center justify-end gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => openEditKr(obj, kr)}
                              className="px-3 py-1.5 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] hover:bg-[#ECEEFF] dark:hover:bg-[#6161FF]/20 text-[#323338] dark:text-white hover:text-[#6161FF] text-xs font-bold border border-[#E6E9EF] dark:border-[#23252F] inline-flex items-center gap-1.5"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              {kr.isAutoSynced ? "Cible" : "Check-in"}
                            </button>
                            <button
                              onClick={() => deleteKeyResult(kr.id)}
                              className="p-1.5 rounded-lg text-[#676879] hover:text-[#E2445C] hover:bg-[#E2445C]/10"
                              title="Supprimer Key Result"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT BUSINESS OBJECTIVE ==================== */}
      {showObjModal && (
        <div
          onClick={() => setShowObjModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveObjective}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-2xl max-h-[92dvh] overflow-y-auto custom-scroll shadow-2xl"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="px-5 py-4 border-b border-[#E6E9EF] dark:border-[#23252F] flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6161FF]">
                  Pilotage Stratégique OKR
                </div>
                <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#111827] dark:text-white">
                  {editingObjId ? "Modifier l'Objectif Business" : "Nouvel Objectif Business (OKR)"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowObjModal(false)}
                className="p-2 rounded-xl hover:bg-[#F6F7FB] dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Section 1: Objective Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111827] dark:text-white flex items-center gap-2 pb-1 border-b border-[#E6E9EF] dark:border-[#23252F]">
                  <Target className="w-4 h-4 text-[#6161FF]" /> 1. Définition de l&apos;Objectif
                </h3>
                <div>
                  <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                    Titre de l&apos;objectif *
                  </label>
                  <input
                    required
                    value={oTitre}
                    onChange={(e) => setOTitre(e.target.value)}
                    placeholder="Ex: Atteindre 60 000 TND de CA facturé au Q2 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                    Stratégie / Plan d&apos;action
                  </label>
                  <textarea
                    rows={2}
                    value={oDesc}
                    onChange={(e) => setODesc(e.target.value)}
                    placeholder="Ex: Prioriser les 40 plus grandes écoles privées du Grand Tunis & Sfax..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm text-[#111827] dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Catégorie
                    </label>
                    <select
                      value={oCat}
                      onChange={(e) => setOCat(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    >
                      {OKR_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Horizon
                    </label>
                    <select
                      value={oPeriodType}
                      onChange={(e) =>
                        setOPeriodType(e.target.value as "MENSUEL" | "TRIMESTRIEL" | "ANNUEL")
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    >
                      {OKR_PERIOD_TYPES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Libellé période *
                    </label>
                    <input
                      required
                      value={oPeriode}
                      onChange={(e) => setOPeriode(e.target.value)}
                      placeholder="Q2 2026 / Avril 2026"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Responsable
                    </label>
                    <input
                      value={oResp}
                      onChange={(e) => setOResp(e.target.value)}
                      placeholder="Hatem"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Date début
                    </label>
                    <input
                      type="date"
                      value={oStart}
                      onChange={(e) => setOStart(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Date fin (Échéance)
                    </label>
                    <input
                      type="date"
                      value={oEnd}
                      onChange={(e) => setOEnd(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Initial Key Results (Create Mode) */}
              {!editingObjId && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1 border-b border-[#E6E9EF] dark:border-[#23252F]">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111827] dark:text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#00C875]" /> 2. Résultats Clés (Key Results chiffrés)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftKrs((prev) => [
                          ...prev,
                          {
                            titre: "",
                            unite: "TND",
                            cible: 10000,
                            autoMetric: "MANUAL",
                            syncMode: "CUMUL",
                          },
                        ])
                      }
                      className="text-xs font-extrabold text-[#6161FF] hover:underline"
                    >
                      + Ajouter une ligne KR
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {draftKrs.map((kr, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            required
                            value={kr.titre}
                            onChange={(e) =>
                              setDraftKrs((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, titre: e.target.value } : x))
                              )
                            }
                            placeholder="Ex: CA Facturé TTC / Écoles signées..."
                            className="flex-1 px-3 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() => setDraftKrs((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg text-[#676879] hover:text-[#E2445C]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={kr.autoMetric}
                            onChange={(e) => {
                              const found = OKR_AUTO_METRICS.find((m) => m.id === e.target.value);
                              setDraftKrs((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        autoMetric: e.target.value,
                                        unite: found?.defaultUnit || x.unite,
                                      }
                                    : x
                                )
                              );
                            }}
                            className="px-2.5 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-xs font-bold"
                          >
                            {OKR_AUTO_METRICS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              step="any"
                              value={kr.cible}
                              onChange={(e) =>
                                setDraftKrs((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, cible: Number(e.target.value) } : x
                                  )
                                )
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-mono font-bold"
                            />
                            <span className="text-xs font-extrabold text-[#4B5563] dark:text-[#A1A6B8] shrink-0">
                              {kr.unite}
                            </span>
                          </div>
                          <select
                            value={kr.syncMode}
                            onChange={(e) =>
                              setDraftKrs((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, syncMode: e.target.value as "CUMUL" | "PERIODE" }
                                    : x
                                )
                              )
                            }
                            className="px-2.5 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-xs font-bold"
                          >
                            <option value="CUMUL">Compteur Cumulé</option>
                            <option value="PERIODE">Strictement sur la période</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#E6E9EF] dark:border-[#23252F] bg-[#FAFBFE] dark:bg-[#0D0E12] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowObjModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-sm font-extrabold shadow-sm"
              >
                {editingObjId ? "Enregistrer l'objectif" : "Créer l'objectif OKR"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT / CHECK-IN KEY RESULT ==================== */}
      {krModalObj && (
        <div
          onClick={() => {
            setKrModalObj(null);
            setEditingKr(null);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveKeyResult}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll shadow-2xl"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="px-5 py-4 border-b border-[#E6E9EF] dark:border-[#23252F] flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#00995A] dark:text-[#00E085]">
                  Key Result · {krModalObj.periode}
                </div>
                <h2 className="font-display font-extrabold text-lg text-[#111827] dark:text-white truncate">
                  {editingKr ? "Piloter & Ajuster le Key Result" : "Ajouter un Key Result"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setKrModalObj(null);
                  setEditingKr(null);
                }}
                className="p-2 rounded-xl hover:bg-[#F6F7FB] dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                  Indicateur clé (Key Result) *
                </label>
                <input
                  required
                  value={krTitre}
                  onChange={(e) => setKrTitre(e.target.value)}
                  placeholder="Ex: Chiffre d'affaires facturé TTC"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                  Source de mesure (Auto-Sync EDUGO ou Manuel)
                </label>
                <select
                  value={krAuto}
                  onChange={(e) => {
                    const found = OKR_AUTO_METRICS.find((m) => m.id === e.target.value);
                    setKrAuto(e.target.value);
                    if (found) setKrUnite(found.defaultUnit);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-bold"
                >
                  {OKR_AUTO_METRICS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                    Cible à atteindre *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={krCible}
                    onChange={(e) => setKrCible(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-base font-mono font-extrabold text-[#6161FF]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                    Unité
                  </label>
                  <select
                    value={krUnite}
                    onChange={(e) => setKrUnite(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm font-bold"
                  >
                    <option value="TND">Dinars Tunisiens (TND)</option>
                    <option value="ECOLES">Écoles signées</option>
                    <option value="DEMOS">Démos</option>
                    <option value="MODULES">Modules CNP</option>
                    <option value="TACHES">Tâches</option>
                    <option value="%">Pourcentage (%)</option>
                    <option value="UNITES">Unités</option>
                  </select>
                </div>
              </div>

              {krAuto === "MANUAL" ? (
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F]">
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Valeur actuelle (Check-in)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={krActuel}
                      onChange={(e) => setKrActuel(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-base font-mono font-extrabold text-[#00995A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                      Valeur de départ
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={krDepart}
                      onChange={(e) => setKrDepart(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-mono font-bold"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#00C875]/10 border border-[#00C875]/30 space-y-2">
                  <div className="text-xs font-extrabold text-[#00854D] dark:text-[#00E085] flex items-center gap-1.5">
                    <Zap className="w-4 h-4" /> Synchronisation automatique activée
                  </div>
                  <p className="text-xs text-[#323338] dark:text-[#D1D5DB]">
                    La valeur actuelle se met à jour en direct dès qu&apos;une école passe en « Signé », qu&apos;une facture est émise/encaissée ou qu&apos;un module CNP est publié.
                  </p>
                  <select
                    value={krSyncMode}
                    onChange={(e) => setKrSyncMode(e.target.value as "CUMUL" | "PERIODE")}
                    className="w-full px-3 py-2 rounded-lg border border-[#00C875]/35 bg-white dark:bg-[#111217] text-xs font-bold"
                  >
                    <option value="CUMUL">Mode Cumul global (tout l&apos;historique actif)</option>
                    <option value="PERIODE">Mode Période stricte (entre date début et date fin de l&apos;objectif)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#323338] dark:text-[#E5E7EB] block mb-1.5">
                  Notes de pilotage / Décisions
                </label>
                <textarea
                  rows={2}
                  value={krNotes}
                  onChange={(e) => setKrNotes(e.target.value)}
                  placeholder="Ex: Relancer les 5 écoles en négociation cette semaine pour sécuriser 22 000 TND..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#17181E] text-sm"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#E6E9EF] dark:border-[#23252F] bg-[#FAFBFE] dark:bg-[#0D0E12] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setKrModalObj(null);
                  setEditingKr(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-sm font-extrabold shadow-sm"
              >
                {editingKr ? "Mettre à jour" : "Ajouter Key Result"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
