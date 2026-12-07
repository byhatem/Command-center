"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp,
  Target,
  GraduationCap,
  Receipt,
  BookMarked,
  FolderKanban,
  ShieldCheck,
  Bell,
  ArrowUpRight,
  X,
} from "lucide-react";
import { FORMATION_STATUSES, FUNNEL_STAGES, WAVES, formatTndClient } from "@/lib/constants";
import { StatusBatteryBar } from "./WorkOsUi";

interface OverviewData {
  crm: {
    totalSchools: number;
    waves: Record<string, { total: number; contacted: number; signed: number }>;
    stages: Record<string, { count: number; totalMillimes: number; weightedMillimes: number }>;
    pipelineWeightedMillimes: number;
    signedArrMillimes: number;
    recallsDue: number;
    withPlatform: number;
  };
  finance: {
    totalDocuments: number;
    caFactureHtMillimes: number;
    caFactureTtcMillimes: number;
    totalEncaisseMillimes: number;
    impayesMillimes: number;
    devisEnCoursMillimes: number;
  };
  formations: {
    totalModules: number;
    mvpModules: number;
    mvpAvgPct: number;
    totalAvgPct: number;
    publishedCount: number;
    byStatus?: Record<string, number>;
  };
  project: {
    totalTasks: number;
    doneTasks: number;
    p0Open: number;
    blockedTasks?: number;
    appAvgPct: number;
    upcomingTasks: Array<{
      id: string;
      axe: string;
      milestone: string;
      titre: string;
      priorite: string;
      statut: string;
      progressionPct: number;
    }>;
  };
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    userEmail: string | null;
    ipAddress: string | null;
    createdAt: string;
  }>;
}

type KpiPopupId = "crm" | "billing" | "cms" | "project" | null;

export default function CockpitView({
  onNavigate,
}: {
  onNavigate: (tab: "cockpit" | "okrs" | "crm" | "agenda" | "billing" | "cms" | "project") => void;
}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [okrs, setOkrs] = useState<
    Array<{
      id: string;
      titre: string;
      periode: string;
      categorie: string;
      progressPct: number;
      timeElapsedPct: number;
      pacingHealth: string;
      keyResults: Array<{ id: string; titre: string; computedValue: number; cible: number; unite: string; progressPct: number }>;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [gaugeMode, setGaugeMode] = useState<"mvp" | "roadmap">("mvp");
  const [activePopup, setActivePopup] = useState<KpiPopupId>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/overview").then((r) => r.json()),
      fetch("/api/okrs").then((r) => (r.ok ? r.json() : { items: [] })),
    ])
      .then(([ov, okrRes]) => {
        setData(ov);
        setOkrs(okrRes?.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[#E2E6F0] dark:bg-[#17181E]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 h-56 rounded-2xl bg-[#E2E6F0] dark:bg-[#17181E]" />
          <div className="lg:col-span-5 h-56 rounded-2xl bg-[#E2E6F0] dark:bg-[#17181E]" />
          <div className="lg:col-span-3 h-56 rounded-2xl bg-[#E2E6F0] dark:bg-[#17181E]" />
        </div>
      </div>
    );
  }

  const funnelSegments = FUNNEL_STAGES.map((st) => ({
    id: st.id,
    label: st.label,
    hex: st.hex,
    count: data.crm.stages[st.id]?.count || 0,
  }));

  // Donut Chart Calculations (201 CNP modules)
  const cnpTotal = Math.max(1, data.formations.totalModules);
  const circumference = 2 * Math.PI * 46; // r=46 -> ~289.02
  const cnpSlices = FORMATION_STATUSES.map((st) => {
    const count = data.formations.byStatus?.[st.id] || 0;
    const pct = Math.round((count / cnpTotal) * 100);
    return { ...st, count, pct, len: (count / cnpTotal) * circumference };
  });
  let donutOffset = 0;

  // Bar Chart Calculations (Pipeline value by active stage)
  const barStages = FUNNEL_STAGES.filter((s) => s.id !== "A_CONTACTER" && s.id !== "PERDU_REPORTE");
  const maxStageVal = Math.max(
    1,
    ...barStages.map((s) => data.crm.stages[s.id]?.totalMillimes || 0)
  );

  // Semi-Circular Gauge
  const gaugePct = gaugeMode === "mvp" ? data.formations.mvpAvgPct : data.project.appAvgPct;
  const gaugeArc = Math.PI * 70; // ~219.9
  const gaugeDash = (Math.min(100, Math.max(0, gaugePct)) / 100) * gaugeArc;
  const encaissePct =
    data.finance.caFactureTtcMillimes > 0
      ? Math.round((data.finance.totalEncaisseMillimes / data.finance.caFactureTtcMillimes) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top 4 Clickable monday.com KPI Widgets with Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          onClick={() => setActivePopup("crm")}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] border-t-4 border-t-[#00C875] hover:shadow-elevated hover:-translate-y-0.5 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-[#676879] dark:text-[#9699A6]">
            <span>Pipeline pondéré</span>
            <span className="w-8 h-8 rounded-xl bg-[#00C875]/15 text-[#00C875] inline-flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight text-[#323338] dark:text-white truncate">
                {formatTndClient(data.crm.pipelineWeightedMillimes)}
              </div>
              <div className="text-[11px] text-[#00995A] dark:text-[#00C875] font-bold font-mono mt-1">
                ARR {formatTndClient(data.crm.signedArrMillimes)}
              </div>
            </div>
            <svg width="60" height="28" viewBox="0 0 60 28" className="shrink-0 opacity-90">
              <polyline
                fill="none"
                stroke="#00C875"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,24 14,19 25,21 37,12 48,9 58,4"
              />
            </svg>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between text-[11px] text-[#676879] dark:text-[#9699A6]">
            <span>{data.crm.totalSchools} écoles · Détails popup</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </button>

        <button
          onClick={() => setActivePopup("billing")}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] border-t-4 border-t-[#FDAB3D] hover:shadow-elevated hover:-translate-y-0.5 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-[#676879] dark:text-[#9699A6]">
            <span>Chiffre facturé</span>
            <span className="w-8 h-8 rounded-xl bg-[#FDAB3D]/15 text-[#FDAB3D] inline-flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight text-[#323338] dark:text-white truncate">
                {formatTndClient(data.finance.caFactureTtcMillimes)}
              </div>
              <div className="text-[11px] text-[#B86E00] dark:text-[#FDAB3D] font-bold font-mono mt-1">
                {encaissePct}% encaissé · {data.finance.totalDocuments} docs
              </div>
            </div>
            <svg width="60" height="28" viewBox="0 0 60 28" className="shrink-0 opacity-90">
              <polyline
                fill="none"
                stroke="#FDAB3D"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,22 15,20 27,15 39,16 49,10 58,6"
              />
            </svg>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E2E6F0] dark:border-[#23252F] flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#676879] dark:text-[#9699A6] font-mono">
            <span>Devis {formatTndClient(data.finance.devisEnCoursMillimes)}</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </button>

        <button
          onClick={() => setActivePopup("cms")}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] border-t-4 border-t-[#0086C0] hover:shadow-elevated hover:-translate-y-0.5 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-[#676879] dark:text-[#9699A6]">
            <span>Mini-Projets CNP</span>
            <span className="w-8 h-8 rounded-xl bg-[#0086C0]/15 text-[#0086C0] inline-flex items-center justify-center">
              <BookMarked className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-2xl font-extrabold font-mono tabular-nums text-[#323338] dark:text-white">
                {data.formations.mvpAvgPct}%
              </div>
              <div className="text-[11px] text-[#676879] dark:text-[#9699A6] mt-1">
                {data.formations.mvpModules} MVP / {data.formations.totalModules} cours
              </div>
            </div>
            <svg width="60" height="28" viewBox="0 0 60 28" className="shrink-0 opacity-90">
              <polyline
                fill="none"
                stroke="#0086C0"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,24 14,22 26,18 38,14 49,10 58,6"
              />
            </svg>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between text-[11px] text-[#676879] dark:text-[#9699A6]">
            <span>{data.formations.publishedCount} publié(s) · Détails popup</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </button>

        <button
          onClick={() => setActivePopup("project")}
          className="text-left p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] border-t-4 border-t-[#6161FF] hover:shadow-elevated hover:-translate-y-0.5 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-[#676879] dark:text-[#9699A6]">
            <span>Roadmap &amp; Gantt</span>
            <span className="w-8 h-8 rounded-xl bg-[#6161FF]/15 text-[#6161FF] inline-flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-2xl font-extrabold font-mono tabular-nums text-[#323338] dark:text-white">
                {data.project.appAvgPct}%
              </div>
              <div className="text-[11px] text-[#676879] dark:text-[#9699A6] mt-1">
                {data.project.p0Open} P0 · {data.project.doneTasks}/{data.project.totalTasks} faites
              </div>
            </div>
            <svg width="60" height="28" viewBox="0 0 60 28" className="shrink-0 opacity-90">
              <polyline
                fill="none"
                stroke="#6161FF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,22 14,18 26,17 38,11 49,8 58,5"
              />
            </svg>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between text-[11px] text-[#676879] dark:text-[#9699A6]">
            <span>{data.project.blockedTasks || 0} bloquée(s) · Détails popup</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </button>
      </div>

      {/* Data-Viz Row: Donut Chart (CNP) + Bar Chart (Pipeline) + Gauge (MVP/Roadmap) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Interactive SVG Donut Chart: 201 Manuels CNP */}
        <div
          onClick={() => onNavigate("cms")}
          className="lg:col-span-4 cursor-pointer p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] hover:border-[#6161FF]/50 transition space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white">
              Statuts Studio CNP
            </h3>
            <span className="text-[11px] font-mono font-bold text-[#6161FF]">
              {data.formations.totalModules} cours →
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-1">
            <svg width="132" height="132" viewBox="0 0 132 132" className="shrink-0">
              <circle
                cx="66"
                cy="66"
                r="46"
                fill="none"
                className="stroke-[#E2E6F0] dark:stroke-[#23252F]"
                strokeWidth="18"
              />
              {cnpSlices.map((sl) => {
                if (sl.count === 0) return null;
                const dashOffset = -donutOffset;
                donutOffset += sl.len;
                return (
                  <circle
                    key={sl.id}
                    cx="66"
                    cy="66"
                    r="46"
                    fill="none"
                    stroke={sl.hex}
                    strokeWidth="18"
                    strokeDasharray={`${Math.max(2, sl.len - 1.5)} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 66 66)"
                  />
                );
              })}
              <text
                x="66"
                y="63"
                textAnchor="middle"
                className="fill-[#323338] dark:fill-white font-display font-extrabold"
                fontSize="20"
              >
                {data.formations.totalModules}
              </text>
              <text x="66" y="79" textAnchor="middle" fill="#676879" fontSize="11">
                manuels
              </text>
            </svg>

            <div className="space-y-1.5 text-xs w-full sm:w-auto min-w-[140px]">
              {cnpSlices.map((sl) => (
                <div key={sl.id} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span style={{ backgroundColor: sl.hex }} className="w-2.5 h-2.5 rounded-sm shrink-0" />
                    <span className="truncate text-[#4B4E69] dark:text-[#C5C8DA]">
                      {sl.label.replace(" ✓", "")}
                    </span>
                  </span>
                  <strong className="font-mono text-[#323338] dark:text-white shrink-0">
                    {sl.count}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Interactive SVG Vertical Bar Chart: Pipeline B2B */}
        <div
          onClick={() => onNavigate("crm")}
          className="lg:col-span-5 cursor-pointer p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] hover:border-[#6161FF]/50 transition space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white">
              Pipeline B2B actif (kTND)
            </h3>
            <span className="text-[11px] font-bold text-[#6161FF]">Ouvrir CRM →</span>
          </div>

          <div className="overflow-x-auto">
            <svg viewBox="0 0 370 150" className="w-full min-w-[300px] h-[150px]">
              <line x1="10" y1="22" x2="360" y2="22" className="stroke-[#E2E6F0] dark:stroke-[#23252F]" strokeDasharray="3,3" />
              <line x1="10" y1="68" x2="360" y2="68" className="stroke-[#E2E6F0] dark:stroke-[#23252F]" strokeDasharray="3,3" />
              <line x1="10" y1="114" x2="360" y2="114" className="stroke-[#E2E6F0] dark:stroke-[#23252F]" />
              {barStages.map((st, idx) => {
                const info = data.crm.stages[st.id] || { count: 0, totalMillimes: 0 };
                const kTnd = Math.round(info.totalMillimes / 1_000_000);
                const h = Math.max(info.count > 0 ? 12 : 4, Math.round((info.totalMillimes / maxStageVal) * 84));
                const x = 18 + idx * 58;
                const y = 114 - h;
                const shortName = st.label.replace(/^\d+\.\s*/, "").slice(0, 6);
                return (
                  <g key={st.id}>
                    <rect x={x} y={y} width="36" height={h} rx="7" fill={st.hex} />
                    <text
                      x={x + 18}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-[#323338] dark:fill-white font-mono font-bold"
                      fontSize="11"
                    >
                      {kTnd}k
                    </text>
                    <text x={x + 18} y="133" textAnchor="middle" fill="#676879" fontSize="11">
                      {shortName}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* 3. Semi-Circular Gauge Widget */}
        <div className="lg:col-span-3 p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] flex flex-col items-center justify-between space-y-2">
          <div className="w-full flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white">Jauge Objectif</h3>
            <div className="inline-flex rounded-lg bg-white dark:bg-[#0D0E12] border border-[#E2E6F0] dark:border-[#23252F] p-0.5 text-[10px] font-bold">
              <button
                onClick={() => setGaugeMode("mvp")}
                className={`px-2 py-0.5 rounded-md ${
                  gaugeMode === "mvp" ? "bg-[#0086C0] text-white" : "text-[#676879]"
                }`}
              >
                CNP
              </button>
              <button
                onClick={() => setGaugeMode("roadmap")}
                className={`px-2 py-0.5 rounded-md ${
                  gaugeMode === "roadmap" ? "bg-[#6161FF] text-white" : "text-[#676879]"
                }`}
              >
                App
              </button>
            </div>
          </div>

          <svg viewBox="0 0 180 108" className="w-44">
            <path
              d="M 20 92 A 70 70 0 0 1 160 92"
              fill="none"
              className="stroke-[#E2E6F0] dark:stroke-[#23252F]"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              d="M 20 92 A 70 70 0 0 1 160 92"
              fill="none"
              stroke={gaugeMode === "mvp" ? "#0086C0" : "#6161FF"}
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(4, gaugeDash)} ${gaugeArc}`}
            />
            <text
              x="90"
              y="78"
              textAnchor="middle"
              className="fill-[#323338] dark:fill-white font-display font-extrabold"
              fontSize="26"
            >
              {gaugePct}%
            </text>
            <text x="90" y="98" textAnchor="middle" fill="#676879" fontSize="11">
              {gaugeMode === "mvp"
                ? `${data.formations.mvpModules} cours MVP`
                : `${data.project.doneTasks}/${data.project.totalTasks} tâches`}
            </text>
          </svg>

          <button
            onClick={() => onNavigate(gaugeMode === "mvp" ? "cms" : "project")}
            className="text-xs font-bold text-[#6161FF] hover:underline"
          >
            {gaugeMode === "mvp" ? "Piloter Studio CNP →" : "Ouvrir Roadmap Gantt →"}
          </button>
        </div>
      </div>

      {/* OKRs & Business Objectives Live Pulse Strip */}
      {okrs.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-extrabold text-sm sm:text-base flex items-center gap-2 text-[#111827] dark:text-white">
                <Target className="w-4 h-4 text-[#FF642E]" /> Pilotage Objectifs Business &amp; OKRs (Sync Live)
              </h3>
              <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                Suivi temps réel de vos cibles CA TND, signatures écoles et production CNP
              </p>
            </div>
            <button
              onClick={() => onNavigate("okrs")}
              className="px-3.5 py-2 rounded-xl bg-[#FF642E]/12 hover:bg-[#FF642E] text-[#D94A17] dark:text-[#FF8457] hover:text-white text-xs font-extrabold transition inline-flex items-center gap-1.5"
            >
              Piloter tous les OKRs <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {okrs.slice(0, 3).map((o) => {
              const barHex =
                o.pacingHealth === "ATTEINT" || o.pacingHealth === "EN_AVANCE"
                  ? "#00C875"
                  : o.pacingHealth === "DANS_LE_RYTHME"
                  ? "#6161FF"
                  : o.pacingHealth === "A_RISQUE"
                  ? "#FDAB3D"
                  : "#E2445C";
              return (
                <div
                  key={o.id}
                  onClick={() => onNavigate("okrs")}
                  className="p-4 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E6F0] dark:border-[#23252F] hover:border-[#FF642E] cursor-pointer transition space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#ECEFF8] dark:bg-[#1E202B] text-[11px] font-extrabold text-[#323338] dark:text-[#E5E7EB]">
                      {o.periode}
                    </span>
                    <span style={{ color: barHex }} className="font-mono font-extrabold text-base">
                      {o.progressPct}%
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm text-[#111827] dark:text-white line-clamp-2 leading-snug">
                    {o.titre}
                  </div>
                  <div className="relative h-2 rounded-full bg-[#ECEFF8] dark:bg-[#1E202B]">
                    <div
                      style={{ width: `${o.progressPct}%`, backgroundColor: barHex }}
                      className="h-full rounded-full"
                    />
                  </div>
                  <div className="space-y-1 pt-0.5">
                    {o.keyResults.slice(0, 2).map((kr) => (
                      <div key={kr.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#4B5563] dark:text-[#9CA3AF] truncate">{kr.titre}</span>
                        <span className="font-mono font-bold text-[#111827] dark:text-white shrink-0">
                          {Math.round(kr.computedValue).toLocaleString("fr-FR")}/{Math.round(kr.cible).toLocaleString("fr-FR")}{" "}
                          {kr.unite === "TND" ? "DT" : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Middle: Waves + Conversion Funnel Battery */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm flex items-center gap-2 text-[#323338] dark:text-white">
                <GraduationCap className="w-4 h-4 text-[#00C875]" /> Pénétration par vagues
              </h3>
              <p className="text-xs text-[#676879] dark:text-[#9699A6] mt-0.5">
                {data.crm.totalSchools} établissements segmentés par priorité
              </p>
            </div>
            {data.crm.recallsDue > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E2445C]/15 text-[#E2445C] text-[11px] font-bold shrink-0">
                <Bell className="w-3 h-3" /> {data.crm.recallsDue} relance(s)
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {WAVES.map((w) => {
              const stat = data.crm.waves[w.id] || { total: 0, contacted: 0, signed: 0 };
              const pct = stat.total ? Math.round((stat.contacted * 100) / stat.total) : 0;
              return (
                <div
                  key={w.id}
                  onClick={() => onNavigate("crm")}
                  style={{ borderLeftColor: w.hex }}
                  className="cursor-pointer p-3.5 rounded-xl bg-white dark:bg-[#0D0E12] border border-[#E2E6F0] dark:border-[#23252F] border-l-4 hover:shadow-sm transition space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#323338] dark:text-white">{w.label}</span>
                    <span className="font-mono text-[11px] text-[#676879] dark:text-[#9699A6]">
                      {stat.contacted}/{stat.total} ·{" "}
                      <strong className="text-[#00995A] dark:text-[#00C875]">{stat.signed} signé(s)</strong>
                    </span>
                  </div>
                  <div className="text-[11px] text-[#676879] dark:text-[#9699A6]">{w.desc}</div>
                  <div className="h-2 w-full rounded-full bg-[#E2E6F0] dark:bg-[#23252F] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(2, pct)}%`, backgroundColor: w.hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Funnel 7 Stages + Status Battery */}
        <div className="xl:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white">
                Entonnoir commercial B2B
              </h3>
              <p className="text-xs text-[#676879] dark:text-[#9699A6] mt-0.5">
                Répartition des {data.crm.totalSchools} établissements et valeur estimée (TND)
              </p>
            </div>
            <button onClick={() => onNavigate("crm")} className="text-xs font-bold text-[#6161FF] hover:underline shrink-0">
              Ouvrir le CRM →
            </button>
          </div>

          <StatusBatteryBar segments={funnelSegments} height="h-3" />

          <div className="space-y-2.5">
            {FUNNEL_STAGES.filter((s) => s.id !== "PERDU_REPORTE").map((st) => {
              const info = data.crm.stages[st.id] || { count: 0, totalMillimes: 0, weightedMillimes: 0 };
              const pct = data.crm.totalSchools ? Math.round((info.count * 1000) / data.crm.totalSchools) / 10 : 0;
              return (
                <div key={st.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span style={{ backgroundColor: st.hex }} className="w-2.5 h-2.5 rounded-sm shrink-0" />
                      <span className="font-semibold text-[#323338] dark:text-white truncate">{st.label}</span>
                      <span className="text-[11px] font-mono text-[#9699A6]">{st.prob}%</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono shrink-0">
                      <span className="text-[11px] text-[#676879] dark:text-[#9699A6]">{formatTndClient(info.totalMillimes)}</span>
                      <span className="font-extrabold w-10 text-right text-[#323338] dark:text-white">{info.count}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white dark:bg-[#0D0E12] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(info.count ? 2 : 0, pct))}%`,
                        backgroundColor: st.hex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Priority Tasks + Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white">
              Feuille de route prioritaire
            </h3>
            <button onClick={() => onNavigate("project")} className="text-xs font-bold text-[#6161FF] hover:underline">
              Ouvrir Roadmap Gantt →
            </button>
          </div>
          <div className="divide-y divide-[#E2E6F0] dark:divide-[#23252F]">
            {data.project.upcomingTasks.map((t) => (
              <button
                key={t.id}
                onClick={() => onNavigate("project")}
                className="w-full py-3 flex items-center justify-between gap-3 text-xs text-left hover:bg-white/70 dark:hover:bg-white/[0.03] px-2 rounded-lg transition"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono shrink-0 text-white ${
                      t.priorite === "P0" ? "bg-[#E2445C]" : "bg-[#FDAB3D]"
                    }`}
                  >
                    {t.priorite}
                  </span>
                  <span className="hidden sm:inline text-[11px] font-mono text-[#9699A6] shrink-0">
                    {t.milestone}
                  </span>
                  <span className="font-semibold text-[#323338] dark:text-white truncate">{t.titre}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-16 h-2 rounded-full bg-[#E2E6F0] dark:bg-[#23252F] overflow-hidden">
                    <div className="h-full bg-[#6161FF] rounded-full" style={{ width: `${t.progressionPct}%` }} />
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#676879] w-8 text-right">
                    {t.progressionPct}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#23252F] space-y-3">
          <h3 className="font-display font-bold text-sm flex items-center gap-2 text-[#323338] dark:text-white">
            <ShieldCheck className="w-4 h-4 text-[#00C875]" /> Journal d&apos;activité &amp; sécurité
          </h3>
          <div className="divide-y divide-[#E2E6F0] dark:divide-[#23252F] max-h-64 overflow-y-auto custom-scroll pr-1">
            {data.auditLogs.length === 0 ? (
              <div className="py-4 text-xs text-[#9699A6]">Aucun événement enregistré.</div>
            ) : (
              data.auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-bold text-[#323338] dark:text-white truncate">
                      {log.action}
                    </div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6] truncate">
                      {log.entityType} {log.entityId ? `· ${log.entityId}` : ""} · {log.userEmail || "système"}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-[#9699A6] shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* KPI Card Detail Popup / Mobile Bottom Sheet */}
      {activePopup && (
        <div
          onClick={() => setActivePopup(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111217] border border-[#E2E6F0] dark:border-[#262832] shadow-2xl overflow-hidden animate-modal-pop text-xs"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1.5 rounded-full bg-[#C3C6D4] dark:bg-[#2E303D]" />
            </div>
            <div className="px-5 py-3.5 border-b border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6161FF]">
                  Synthèse détaillée
                </div>
                <h2 className="font-display text-base font-extrabold text-[#323338] dark:text-white">
                  {activePopup === "crm"
                    ? "Pipeline Commercial B2B (660 Écoles)"
                    : activePopup === "billing"
                    ? "Trésorerie & Facturation Tunisie"
                    : activePopup === "cms"
                    ? "Studio CNP · Mini-Projets Éditoriaux"
                    : "Roadmap Produit & Dépendances"}
                </h2>
              </div>
              <button
                onClick={() => setActivePopup(null)}
                className="w-8 h-8 rounded-xl bg-[#F6F7FB] dark:bg-[#191A21] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {activePopup === "crm" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Pipeline pondéré</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#00C875]">
                      {formatTndClient(data.crm.pipelineWeightedMillimes)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">ARR Signé</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5">
                      {formatTndClient(data.crm.signedArrMillimes)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Écoles déjà équipées</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5">{data.crm.withPlatform}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Relances échues</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#E2445C]">
                      {data.crm.recallsDue}
                    </div>
                  </div>
                </div>
              )}

              {activePopup === "billing" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Facturé TTC</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5">
                      {formatTndClient(data.finance.caFactureTtcMillimes)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Encaissé</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#00C875]">
                      {formatTndClient(data.finance.totalEncaisseMillimes)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Reste à encaisser</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#FDAB3D]">
                      {formatTndClient(data.finance.impayesMillimes)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Devis actifs</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#6161FF]">
                      {formatTndClient(data.finance.devisEnCoursMillimes)}
                    </div>
                  </div>
                </div>
              )}

              {activePopup === "cms" && (
                <div className="space-y-3">
                  <StatusBatteryBar
                    height="h-3"
                    segments={cnpSlices.map((s) => ({ id: s.id, label: s.label, hex: s.hex, count: s.count }))}
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                      <div className="text-[#676879]">Pack MVP Examens</div>
                      <div className="font-mono font-extrabold text-sm mt-0.5 text-[#0086C0]">
                        {data.formations.mvpAvgPct}% ({data.formations.mvpModules} cours)
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                      <div className="text-[#676879]">Publiés prêts</div>
                      <div className="font-mono font-extrabold text-sm mt-0.5 text-[#00C875]">
                        {data.formations.publishedCount} / {data.formations.totalModules}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePopup === "project" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Avancement App</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#6161FF]">
                      {data.project.appAvgPct}%
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Tâches terminées</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#00C875]">
                      {data.project.doneTasks} / {data.project.totalTasks}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Critiques P0 ouvertes</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#E2445C]">
                      {data.project.p0Open}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E]">
                    <div className="text-[#676879]">Tâches bloquées</div>
                    <div className="font-mono font-extrabold text-sm mt-0.5 text-[#FDAB3D]">
                      {data.project.blockedTasks || 0}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E6F0] dark:border-[#23252F] bg-[#F6F7FB] dark:bg-[#0D0E12] flex justify-end gap-2">
              <button
                onClick={() => setActivePopup(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E6F0] dark:border-[#262832] font-semibold"
              >
                Fermer
              </button>
              <button
                onClick={() => {
                  const target = activePopup;
                  setActivePopup(null);
                  if (target) onNavigate(target);
                }}
                className="px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white font-bold"
              >
                Ouvrir le module →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
