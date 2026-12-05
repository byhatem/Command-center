"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp,
  Building2,
  FileText,
  BookOpen,
  Kanban,
  ShieldCheck,
  Bell,
  ArrowUpRight,
} from "lucide-react";
import { FUNNEL_STAGES, WAVES, formatTndClient } from "@/lib/constants";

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
  };
  project: {
    totalTasks: number;
    doneTasks: number;
    p0Open: number;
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

export default function CockpitView({
  onNavigate,
}: {
  onNavigate: (tab: "cockpit" | "crm" | "agenda" | "billing" | "cms" | "project") => void;
}) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-[#ECEAE4] dark:bg-[#161922]" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate("crm")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#141519]/40 dark:hover:border-white/25 shadow-card transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7A7D87]">
            <span>Pipeline pondéré</span>
            <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight text-[#141519] dark:text-white">
            {formatTndClient(data.crm.pipelineWeightedMillimes)}
          </div>
          <div className="mt-3 pt-3 border-t border-[#F0EFEA] dark:border-[#1E212B] flex items-center justify-between text-xs">
            <span className="text-[#0F766E] dark:text-teal-400 font-semibold font-mono">
              ARR {formatTndClient(data.crm.signedArrMillimes)}
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8E99] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </button>

        <button
          onClick={() => onNavigate("billing")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#141519]/40 dark:hover:border-white/25 shadow-card transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7A7D87]">
            <span>Chiffre facturé</span>
            <FileText className="w-4 h-4 text-[#636670]" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight text-[#141519] dark:text-white">
            {formatTndClient(data.finance.caFactureTtcMillimes)}
          </div>
          <div className="mt-3 pt-3 border-t border-[#F0EFEA] dark:border-[#1E212B] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-[#636670] dark:text-[#8A8E99] font-mono">
            <span>
              Encaissé{" "}
              <strong className="text-[#0F766E] dark:text-teal-400">
                {formatTndClient(data.finance.totalEncaisseMillimes)}
              </strong>
            </span>
            <span>Devis {formatTndClient(data.finance.devisEnCoursMillimes)}</span>
          </div>
        </button>

        <button
          onClick={() => onNavigate("cms")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#141519]/40 dark:hover:border-white/25 shadow-card transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7A7D87]">
            <span>Production CNP MVP</span>
            <BookOpen className="w-4 h-4 text-[#636670]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#141519] dark:text-white">
              {data.formations.mvpAvgPct}%
            </span>
            <span className="text-xs text-[#7A7D87]">
              {data.formations.mvpModules} prioritaires / {data.formations.totalModules}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-[#F0EFEA] dark:border-[#1E212B]">
            <div className="h-1.5 w-full rounded-full bg-[#ECEAE4] dark:bg-[#21242E] overflow-hidden">
              <div
                className="h-full bg-[#141519] dark:bg-[#F7F6F3] rounded-full transition-all"
                style={{ width: `${Math.max(4, data.formations.mvpAvgPct)}%` }}
              />
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate("project")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#141519]/40 dark:hover:border-white/25 shadow-card transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7A7D87]">
            <span>Roadmap Produit</span>
            <Kanban className="w-4 h-4 text-[#636670]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#141519] dark:text-white">
              {data.project.appAvgPct}%
            </span>
            <span className="text-xs text-[#7A7D87]">
              {data.project.p0Open} P0 · {data.project.doneTasks}/{data.project.totalTasks} faites
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-[#F0EFEA] dark:border-[#1E212B]">
            <div className="h-1.5 w-full rounded-full bg-[#ECEAE4] dark:bg-[#21242E] overflow-hidden">
              <div
                className="h-full bg-[#0F766E] dark:bg-teal-400 rounded-full transition-all"
                style={{ width: `${Math.max(6, data.project.appAvgPct)}%` }}
              />
            </div>
          </div>
        </button>
      </div>

      {/* Middle: Waves + Conversion Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] shadow-card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-2 text-[#141519] dark:text-white">
                <Building2 className="w-4 h-4 text-[#0F766E]" /> Pénétration par vagues
              </h3>
              <p className="text-xs text-[#7A7D87] mt-0.5">
                {data.crm.totalSchools} établissements segmentés par priorité
              </p>
            </div>
            {data.crm.recallsDue > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-400 text-[11px] font-semibold shrink-0">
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
                  className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-[#0E1015] border border-[#ECEAE4] dark:border-[#1E212B] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#141519] dark:text-white">{w.label}</span>
                    <span className="font-mono text-[11px] text-[#636670] dark:text-[#8A8E99]">
                      {stat.contacted}/{stat.total} ·{" "}
                      <strong className="text-[#0F766E] dark:text-teal-400">{stat.signed} signé(s)</strong>
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7A7D87]">{w.desc}</div>
                  <div className="h-1.5 w-full rounded-full bg-[#E5E2DA] dark:bg-[#21242E] overflow-hidden">
                    <div
                      className="h-full bg-[#141519] dark:bg-[#F7F6F3] rounded-full"
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Funnel 7 Stages */}
        <div className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] shadow-card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[#141519] dark:text-white">
                Entonnoir commercial B2B
              </h3>
              <p className="text-xs text-[#7A7D87] mt-0.5">
                Répartition des {data.crm.totalSchools} établissements et valeur estimée (TND)
              </p>
            </div>
            <button
              onClick={() => onNavigate("crm")}
              className="text-xs font-semibold text-[#141519] dark:text-white hover:text-[#0F766E] dark:hover:text-teal-400 transition shrink-0"
            >
              Ouvrir le Kanban →
            </button>
          </div>

          <div className="space-y-3">
            {FUNNEL_STAGES.filter((s) => s.id !== "PERDU_REPORTE").map((st) => {
              const info = data.crm.stages[st.id] || { count: 0, totalMillimes: 0, weightedMillimes: 0 };
              const pct = data.crm.totalSchools ? Math.round((info.count * 1000) / data.crm.totalSchools) / 10 : 0;
              return (
                <div key={st.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${st.color}`} />
                      <span className="font-medium text-[#141519] dark:text-white truncate">{st.label}</span>
                      <span className="text-[11px] font-mono text-[#8A8E99]">{st.prob}%</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono shrink-0">
                      <span className="text-[11px] text-[#7A7D87]">{formatTndClient(info.totalMillimes)}</span>
                      <span className="font-bold w-10 text-right text-[#141519] dark:text-white">{info.count}</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F0EFEA] dark:bg-[#1E212B] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${st.color}`}
                      style={{ width: `${Math.min(100, Math.max(info.count ? 2 : 0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Priority Tasks + Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#141519] dark:text-white">
              Feuille de route prioritaire
            </h3>
            <button
              onClick={() => onNavigate("project")}
              className="text-xs font-semibold text-[#141519] dark:text-white hover:text-[#0F766E] transition"
            >
              Tout piloter →
            </button>
          </div>
          <div className="divide-y divide-[#F0EFEA] dark:divide-[#1E212B]">
            {data.project.upcomingTasks.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono shrink-0 ${
                      t.priorite === "P0"
                        ? "bg-rose-500/12 text-rose-700 dark:text-rose-400"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {t.priorite}
                  </span>
                  <span className="hidden sm:inline text-[11px] font-mono text-[#8A8E99] shrink-0">
                    {t.milestone}
                  </span>
                  <span className="font-medium text-[#141519] dark:text-white truncate">{t.titre}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-16 h-1.5 rounded-full bg-[#ECEAE4] dark:bg-[#21242E] overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E] dark:bg-teal-400 rounded-full"
                      style={{ width: `${t.progressionPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[#7A7D87] w-8 text-right">
                    {t.progressionPct}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] shadow-card space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-2 text-[#141519] dark:text-white">
            <ShieldCheck className="w-4 h-4 text-[#0F766E]" /> Journal d&apos;activité &amp; sécurité
          </h3>
          <div className="divide-y divide-[#F0EFEA] dark:divide-[#1E212B] max-h-64 overflow-y-auto custom-scroll pr-1">
            {data.auditLogs.length === 0 ? (
              <div className="py-4 text-xs text-[#8A8E99]">Aucun événement enregistré.</div>
            ) : (
              data.auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-semibold text-[#141519] dark:text-white truncate">
                      {log.action}
                    </div>
                    <div className="text-[11px] text-[#7A7D87] truncate">
                      {log.entityType} {log.entityId ? `· ${log.entityId}` : ""} · {log.userEmail || "système"}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-[#8A8E99] shrink-0">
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
    </div>
  );
}
