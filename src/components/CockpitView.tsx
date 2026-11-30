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
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800/60" />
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
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Pipeline Pondéré (660 écoles)</span>
            <TrendingUp className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {formatTndClient(data.crm.pipelineWeightedMillimes)}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              ARR Signé : {formatTndClient(data.crm.signedArrMillimes)}
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500" />
          </div>
        </button>

        <button
          onClick={() => onNavigate("billing")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">CA Facturé &amp; Encaissé (TND)</span>
            <FileText className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {formatTndClient(data.finance.caFactureTtcMillimes)}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>
              Encaissé : <strong className="text-emerald-600 dark:text-emerald-400">{formatTndClient(data.finance.totalEncaisseMillimes)}</strong>
            </span>
            <span>Devis : {formatTndClient(data.finance.devisEnCoursMillimes)}</span>
          </div>
        </button>

        <button
          onClick={() => onNavigate("cms")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-violet-500 transition group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Formations MVP (9ème &amp; Bac)</span>
            <BookOpen className="w-4 h-4 text-violet-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">{data.formations.mvpAvgPct}%</span>
            <span className="text-xs text-slate-500">
              sur {data.formations.mvpModules} manuels prioritaires / {data.formations.totalModules} CNP
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full"
              style={{ width: `${Math.max(4, data.formations.mvpAvgPct)}%` }}
            />
          </div>
        </button>

        <button
          onClick={() => onNavigate("project")}
          className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 transition group"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">Mode Projet (App Existante)</span>
            <Kanban className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">{data.project.appAvgPct}%</span>
            <span className="text-xs text-slate-500">
              {data.project.p0Open} tâches P0 actives · {data.project.doneTasks}/{data.project.totalTasks} faites
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full"
              style={{ width: `${Math.max(6, data.project.appAvgPct)}%` }}
            />
          </div>
        </button>
      </div>

      {/* Middle: Waves + Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Waves Progress */}
        <div className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-500" /> Prospection par Vagues (660 écoles)
              </h3>
              <p className="text-xs text-slate-500">Suivi de pénétration commerciale par vague priorisée</p>
            </div>
            {data.crm.recallsDue > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                <Bell className="w-3.5 h-3.5" /> {data.crm.recallsDue} relance(s)
              </span>
            )}
          </div>

          <div className="space-y-3">
            {WAVES.map((w) => {
              const stat = data.crm.waves[w.id] || { total: 0, contacted: 0, signed: 0 };
              const pct = stat.total ? Math.round((stat.contacted * 100) / stat.total) : 0;
              return (
                <div
                  key={w.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{w.label}</span>
                    <span className="font-mono text-slate-500">
                      {stat.contacted}/{stat.total} avancés · <strong className="text-emerald-600">{stat.signed} signé(s)</strong>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{w.desc}</div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(2, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Funnel 7 Stages */}
        <div className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm">Entonnoir de Conversion B2B (7 Étapes)</h3>
              <p className="text-xs text-slate-500">
                Répartition des {data.crm.totalSchools} établissements et valeur estimée en TND
              </p>
            </div>
            <button
              onClick={() => onNavigate("crm")}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Ouvrir le Kanban →
            </button>
          </div>

          <div className="space-y-2.5">
            {FUNNEL_STAGES.filter((s) => s.id !== "PERDU_REPORTE").map((st) => {
              const info = data.crm.stages[st.id] || { count: 0, totalMillimes: 0, weightedMillimes: 0 };
              const pct = data.crm.totalSchools ? Math.round((info.count * 1000) / data.crm.totalSchools) / 10 : 0;
              return (
                <div key={st.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${st.color}`} />
                      <span className="font-medium">{st.label}</span>
                      <span className="text-[11px] text-slate-400">({st.prob}%)</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-slate-500">{formatTndClient(info.totalMillimes)}</span>
                      <span className="font-bold w-12 text-right">{info.count}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${st.color}`} style={{ width: `${Math.min(100, Math.max(info.count ? 2 : 0, pct))}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Priority P0 Tasks + Security Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Roadmap Prioritaire Active (Mode Projet)</h3>
            <button onClick={() => onNavigate("project")} className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Tout piloter →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.project.upcomingTasks.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        t.priorite === "P0"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {t.priorite}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{t.milestone}</span>
                    <span className="font-semibold truncate">{t.titre}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${t.progressionPct}%` }} />
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 w-8 text-right">{t.progressionPct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Journal d&apos;Audit &amp; Sécurité (Immuable)
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto custom-scroll pr-1">
            {data.auditLogs.length === 0 ? (
              <div className="text-xs text-slate-500">Aucun événement enregistré.</div>
            ) : (
              data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400 truncate">
                      {log.action}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {log.entityType} {log.entityId ? `· ${log.entityId}` : ""} ({log.userEmail || "sys"})
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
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
