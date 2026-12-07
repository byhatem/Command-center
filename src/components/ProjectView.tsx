"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  CheckCircle2,
  Flag,
  Trash2,
  Pencil,
  Calendar,
  Building2,
  GanttChart,
  Kanban,
  Table2,
  Users,
  GitBranch,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Zap,
  X,
} from "lucide-react";
import { MILESTONES, TASK_AXES, TASK_STATUSES } from "@/lib/constants";
import { MondayStatusSelect, OwnerAvatar, StatusBatteryBar } from "./WorkOsUi";

interface TaskRecord {
  id: string;
  axe: string;
  epic: string;
  milestone: string;
  titre: string;
  description: string;
  priorite: string;
  statut: string;
  progressionPct: number;
  debloqueVague: string;
  assignee: string;
  dateDebut?: string | null;
  echeance: string | null;
  dependsOnIds?: string;
  formationId?: string | null;
  bloqueRaison?: string;
  schoolId?: string | null;
  school?: { id: string; nom: string; gouvernorat: string } | null;
}

function parseDeps(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function fmtShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

const PRIO_BADGE: Record<string, string> = {
  P0: "bg-[#E2445C] text-white",
  P1: "bg-[#FDAB3D] text-white",
  P2: "bg-[#579BFC] text-white",
};

export default function ProjectView() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [viewMode, setViewMode] = useState<"board" | "kanban" | "gantt" | "workload">("board");
  const [groupBy, setGroupBy] = useState<"milestone" | "axe">("milestone");
  const [axeFilter, setAxeFilter] = useState("");
  const [milestoneFilter, setMilestoneFilter] = useState("");
  const [onlyWithDeps, setOnlyWithDeps] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [mobileStage, setMobileStage] = useState("");
  const activeMobileStage = mobileStage || TASK_STATUSES[0]?.id || "";

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [axe, setAxe] = useState("APP_EXISTANTE");
  const [epic, setEpic] = useState("App EDUGO");
  const [milestone, setMilestone] = useState("J30_MVP");
  const [priorite, setPriorite] = useState("P1");
  const [debloqueVague, setDebloqueVague] = useState("V1");
  const [assignee, setAssignee] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [echeance, setEcheance] = useState("");
  const [dependsOnList, setDependsOnList] = useState<string[]>([]);
  const [bloqueRaison, setBloqueRaison] = useState("");
  const [schoolId, setSchoolId] = useState<string>("");
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolMatches, setSchoolMatches] = useState<Array<{ id: string; nom: string; gouvernorat: string }>>([]);
  const [selectedSchoolName, setSelectedSchoolName] = useState("");
  const [toast, setToast] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  const loadTasks = useCallback(async () => {
    const params = new URLSearchParams();
    if (axeFilter) params.set("axe", axeFilter);
    if (milestoneFilter) params.set("milestone", milestoneFilter);
    const res = await fetch(`/api/tasks?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setTasks(d.items || []);
    }
  }, [axeFilter, milestoneFilter]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!showModal || !schoolQuery.trim()) {
      setSchoolMatches([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/schools?q=${encodeURIComponent(schoolQuery)}&limit=6`);
      if (res.ok) {
        const d = await res.json();
        setSchoolMatches(d.items || []);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [showModal, schoolQuery]);

  function openCreate(presetMilestone?: string, presetAxe?: string) {
    setEditingId(null);
    setTitre("");
    setDescription("");
    setAxe(presetAxe || "APP_EXISTANTE");
    setEpic("App EDUGO");
    setMilestone(presetMilestone || "J30_MVP");
    setPriorite("P1");
    setDebloqueVague("V1");
    setAssignee("");
    setDateDebut(new Date().toISOString().slice(0, 10));
    setEcheance("");
    setDependsOnList([]);
    setBloqueRaison("");
    setSchoolId("");
    setSelectedSchoolName("");
    setSchoolQuery("");
    setShowModal(true);
  }

  function openEdit(t: TaskRecord) {
    setEditingId(t.id);
    setTitre(t.titre);
    setDescription(t.description || "");
    setAxe(t.axe);
    setEpic(t.epic);
    setMilestone(t.milestone);
    setPriorite(t.priorite);
    setDebloqueVague(t.debloqueVague || "V1");
    setAssignee(t.assignee || "");
    setDateDebut(toDateInput(t.dateDebut));
    setEcheance(toDateInput(t.echeance));
    setDependsOnList(parseDeps(t.dependsOnIds));
    setBloqueRaison(t.bloqueRaison || "");
    setSchoolId(t.schoolId || "");
    setSelectedSchoolName(t.school?.nom || "");
    setSchoolQuery("");
    setShowModal(true);
  }

  async function moveTask(id: string, statut: string) {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, statut, progressionPct: statut === "FAIT" ? 100 : t.progressionPct } : t))
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, statut }),
    });
    notify("Statut mis à jour !");
  }

  async function updatePct(id: string, progressionPct: number) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, progressionPct } : t)));
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, progressionPct }),
    });
  }

  async function saveTask(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      axe,
      epic,
      milestone,
      titre,
      description,
      priorite,
      debloqueVague,
      assignee,
      dateDebut: dateDebut || null,
      echeance: echeance || null,
      dependsOnIds: dependsOnList.filter((d) => d !== editingId).join(","),
      bloqueRaison,
      schoolId: schoolId || null,
    };
    const res = editingId
      ? await fetch("/api/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingId, ...payload }),
        })
      : await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
    if (res.ok) {
      setShowModal(false);
      loadTasks();
      notify(editingId ? "Tâche mise à jour !" : "Tâche ajoutée à la roadmap !");
    }
  }

  async function deleteTask(id: string) {
    if (!confirm("Supprimer cette tâche ?")) return;
    await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
    loadTasks();
    notify("Tâche supprimée.");
  }

  // Dependency graph helpers
  const taskMap = useMemo(() => {
    const m = new Map<string, TaskRecord>();
    for (const t of tasks) m.set(t.id, t);
    return m;
  }, [tasks]);

  const depInfoMap = useMemo(() => {
    const info = new Map<
      string,
      { preds: TaskRecord[]; unmetPreds: TaskRecord[]; unlocks: TaskRecord[]; isBlocked: boolean }
    >();
    const unlocksCount = new Map<string, TaskRecord[]>();
    for (const t of tasks) {
      for (const pid of parseDeps(t.dependsOnIds)) {
        if (!unlocksCount.has(pid)) unlocksCount.set(pid, []);
        unlocksCount.get(pid)!.push(t);
      }
    }
    for (const t of tasks) {
      const preds = parseDeps(t.dependsOnIds)
        .map((id) => taskMap.get(id))
        .filter((x): x is TaskRecord => Boolean(x));
      const unmetPreds = preds.filter((p) => p.statut !== "FAIT");
      const unlocks = unlocksCount.get(t.id) || [];
      const isBlocked = unmetPreds.length > 0 || Boolean(t.bloqueRaison && t.bloqueRaison.trim());
      info.set(t.id, { preds, unmetPreds, unlocks, isBlocked });
    }
    return info;
  }, [tasks, taskMap]);

  const visibleTasks = useMemo(() => {
    if (!onlyWithDeps) return tasks;
    return tasks.filter((t) => {
      const d = depInfoMap.get(t.id);
      return Boolean(d && (d.preds.length > 0 || d.unlocks.length > 0 || d.isBlocked));
    });
  }, [tasks, onlyWithDeps, depInfoMap]);

  // Global status battery
  const statusSegments = useMemo(
    () =>
      TASK_STATUSES.map((st) => ({
        id: st.id,
        label: st.label,
        hex: st.hex,
        count: tasks.filter((t) => t.statut === st.id).length,
      })),
    [tasks]
  );

  const blockedTotal = useMemo(
    () => tasks.filter((t) => depInfoMap.get(t.id)?.isBlocked && t.statut !== "FAIT").length,
    [tasks, depInfoMap]
  );

  const depLinksTotal = useMemo(
    () => tasks.reduce((acc, t) => acc + parseDeps(t.dependsOnIds).length, 0),
    [tasks]
  );

  // Groups for Table Board
  const groups = useMemo(() => {
    if (groupBy === "milestone") {
      return MILESTONES.map((m) => ({
        id: m.id,
        label: m.label,
        color: m.hex,
        items: visibleTasks.filter((t) => t.milestone === m.id),
      }));
    }
    return TASK_AXES.map((a) => ({
      id: a.id,
      label: a.label,
      color: a.hex,
      items: visibleTasks.filter((t) => t.axe === a.id),
    }));
  }, [visibleTasks, groupBy]);

  // Gantt 6-month timeline
  const ganttRange = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const months = Array.from({ length: 6 }, (_, i) => {
      const mStart = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const mEnd = new Date(start.getFullYear(), start.getMonth() + i + 1, 0);
      return {
        label: mStart.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }),
        start: mStart,
        end: mEnd,
      };
    });
    const rangeStartMs = months[0].start.getTime();
    const rangeEndMs = months[months.length - 1].end.getTime();
    const spanMs = Math.max(1, rangeEndMs - rangeStartMs);
    const todayPct = Math.min(100, Math.max(0, ((Date.now() - rangeStartMs) / spanMs) * 100));
    return { months, rangeStartMs, rangeEndMs, spanMs, todayPct };
  }, []);

  // Workload by Assignee
  const workloadByOwner = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const t of visibleTasks) {
      const owner = (t.assignee || "").trim() || "Non assigné";
      if (!map.has(owner)) map.set(owner, []);
      map.get(owner)!.push(t);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [visibleTasks]);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-[#181B34] text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-[#6161FF]/40">
          <CheckCircle2 className="w-4 h-4 text-[#00C875]" /> {toast}
        </div>
      )}

      {/* Top Board Health + Status Battery */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
            <div className="text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">Total tâches</div>
            <div className="text-xl font-extrabold font-mono mt-0.5 text-[#323338] dark:text-white">
              {tasks.length}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
            <div className="text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">Terminées</div>
            <div className="text-xl font-extrabold font-mono mt-0.5 text-[#00C875]">
              {tasks.filter((t) => t.statut === "FAIT").length}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
            <div className="text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">Dépendances actives</div>
            <div className="text-xl font-extrabold font-mono mt-0.5 text-[#6161FF]">{depLinksTotal}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
            <div className="text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">Bloquées / En attente</div>
            <div
              className={`text-xl font-extrabold font-mono mt-0.5 ${
                blockedTotal > 0 ? "text-[#E2445C]" : "text-[#00C875]"
              }`}
            >
              {blockedTotal}
            </div>
          </div>
        </div>
        <StatusBatteryBar segments={statusSegments} height="h-3" />
      </div>

      {/* View Switcher + Filters Toolbar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex w-full lg:w-auto overflow-x-auto no-scrollbar rounded-xl border border-[#E6E9EF] dark:border-[#30355B] p-1 bg-[#F6F7FB] dark:bg-[#181B34] gap-1 text-xs">
            {[
              { id: "board", label: "Tableau", full: "Tableau Groupé", Icon: Table2 },
              { id: "kanban", label: "Kanban", full: "Kanban", Icon: Kanban },
              { id: "gantt", label: "Gantt", full: "Roadmap Gantt", Icon: GanttChart },
              { id: "workload", label: "Charge", full: "Charge Équipe", Icon: Users },
            ].map(({ id, label, full, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  onClick={() => setViewMode(id as "board" | "kanban" | "gantt" | "workload")}
                  className={`flex-1 lg:flex-initial justify-center px-3 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition min-h-[38px] ${
                    active
                      ? "bg-[#6161FF] text-white shadow-sm"
                      : "text-[#676879] dark:text-[#9699A6] hover:bg-white dark:hover:bg-[#212542]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="sm:hidden">{label}</span>
                  <span className="hidden sm:inline">{full}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "board" && (
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as "milestone" | "axe")}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] text-xs font-bold text-[#6161FF]"
              >
                <option value="milestone">Grouper par Jalon</option>
                <option value="axe">Grouper par Axe</option>
              </select>
            )}
            <select
              value={milestoneFilter}
              onChange={(e) => setMilestoneFilter(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] text-xs font-semibold"
            >
              <option value="">Tous les jalons</option>
              {MILESTONES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => openCreate()}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nouvelle tâche
            </button>
          </div>
        </div>

        {/* Axe pills + Dependencies filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 sm:pb-0">
            <button
              onClick={() => setAxeFilter("")}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 ${
                axeFilter === ""
                  ? "bg-[#323338] dark:bg-[#6161FF] text-white border-transparent"
                  : "border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
              }`}
            >
              Tous ({tasks.length})
            </button>
            {TASK_AXES.map((a) => (
              <button
                key={a.id}
                onClick={() => setAxeFilter(a.id)}
                style={axeFilter === a.id ? { backgroundColor: a.hex, borderColor: a.hex } : undefined}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 transition ${
                  axeFilter === a.id
                    ? "text-white"
                    : "border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6161FF] cursor-pointer px-2.5 py-1.5 rounded-xl bg-[#ECEEFF] dark:bg-[#6161FF]/15">
            <input
              type="checkbox"
              checked={onlyWithDeps}
              onChange={(e) => setOnlyWithDeps(e.target.checked)}
            />
            <GitBranch className="w-3.5 h-3.5" /> Chemin critique &amp; dépendances
          </label>
        </div>
      </div>

      {/* ==================== VIEW 1: MONDAY.COM GROUPED TABLE BOARD ==================== */}
      {viewMode === "board" && (
        <div className="space-y-4">
          {groups.map((grp) => {
            const collapsed = Boolean(collapsedGroups[grp.id]);
            const grpSegments = TASK_STATUSES.map((st) => ({
              id: st.id,
              label: st.label,
              hex: st.hex,
              count: grp.items.filter((i) => i.statut === st.id).length,
            }));
            const avg = grp.items.length
              ? Math.round(grp.items.reduce((s, t) => s + t.progressionPct, 0) / grp.items.length)
              : 0;

            return (
              <div
                key={grp.id}
                style={{ borderLeftColor: grp.color }}
                className="rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] border-l-4 shadow-card overflow-hidden"
              >
                <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E9EF] dark:border-[#30355B] bg-[#FAFBFE] dark:bg-[#1C203D]/60">
                  <button
                    onClick={() => setCollapsedGroups((p) => ({ ...p, [grp.id]: !p[grp.id] }))}
                    className="inline-flex items-center gap-2 font-extrabold text-sm"
                    style={{ color: grp.color }}
                  >
                    {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    <span>{grp.label}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#181B34] text-[#676879] font-mono text-[11px]">
                      {grp.items.length}
                    </span>
                  </button>

                  <div className="flex items-center gap-3 flex-1 sm:flex-initial sm:w-64">
                    <StatusBatteryBar segments={grpSegments} height="h-2" />
                    <span className="font-mono text-[11px] font-bold text-[#676879] w-9 text-right">{avg}%</span>
                    <button
                      onClick={() =>
                        openCreate(
                          groupBy === "milestone" ? grp.id : undefined,
                          groupBy === "axe" ? grp.id : undefined
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] text-[11px] font-bold whitespace-nowrap"
                    >
                      + Tâche
                    </button>
                  </div>
                </div>

                {!collapsed && (
                  <>
                    {grp.items.length === 0 ? (
                      <div className="p-5 text-center text-xs text-[#9699A6]">
                        Aucune tâche dans ce groupe.
                      </div>
                    ) : (
                      <>
                        {/* Mobile Cards (< md) */}
                        <div className="md:hidden divide-y divide-[#E6E9EF] dark:divide-[#23252F]">
                          {grp.items.map((t) => {
                            const dep = depInfoMap.get(t.id);
                            return (
                              <div
                                key={t.id}
                                onClick={() => openEdit(t)}
                                className="p-3.5 space-y-2.5 text-xs cursor-pointer active:bg-[#F6F7FB] dark:active:bg-white/[0.03] transition"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${PRIO_BADGE[t.priorite] || PRIO_BADGE.P2}`}>
                                        {t.priorite}
                                      </span>
                                      <span className="text-[11px] text-[#676879] truncate">{t.epic}</span>
                                    </div>
                                    <div className="font-bold text-sm text-left text-[#323338] dark:text-white leading-snug">
                                      {t.titre}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                    <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-[#676879] hover:text-[#6161FF]">
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => deleteTask(t.id)} className="p-1.5 rounded-lg text-[#676879] hover:text-[#E2445C]">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {dep?.isBlocked && t.statut !== "FAIT" && (
                                  <div className="px-2.5 py-1.5 rounded-lg bg-[#E2445C]/10 border border-[#E2445C]/30 text-[#E2445C] text-[11px] font-semibold flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">
                                      {t.bloqueRaison ||
                                        `Attend : ${dep.unmetPreds.map((p) => p.titre).join(", ")}`}
                                    </span>
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                  <MondayStatusSelect
                                    value={t.statut}
                                    options={TASK_STATUSES}
                                    onChange={(val) => moveTask(t.id, val)}
                                  />
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#17181E]">
                                    <OwnerAvatar name={t.assignee} size="xs" />
                                    <span className="text-[11px] font-semibold">{t.assignee || "Non assigné"}</span>
                                  </div>
                                  {(t.dateDebut || t.echeance) && (
                                    <span className="px-2 py-1 rounded-lg bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] font-mono text-[10px] font-bold">
                                      {fmtShortDate(t.dateDebut)} → {fmtShortDate(t.echeance)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop Table (md+) */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-[#E6E9EF] dark:border-[#23252F]">
                              <tr>
                                <th className="py-3 px-3.5 min-w-[270px]">Élément / Tâche</th>
                                <th className="py-3 px-3">Responsable</th>
                                <th className="py-3 px-3">Statut</th>
                                <th className="py-3 px-3">Priorité</th>
                                <th className="py-3 px-3">Timeline</th>
                                <th className="py-3 px-3">Dépendances</th>
                                <th className="py-3 px-3 w-32">Avancement</th>
                                <th className="py-3 px-3.5 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E6E9EF] dark:divide-[#30355B]">
                              {grp.items.map((t) => {
                                const dep = depInfoMap.get(t.id);
                                const overdue =
                                  t.echeance && t.statut !== "FAIT" && new Date(t.echeance) < new Date();
                                return (
                                  <tr key={t.id} className="hover:bg-[#F6F7FB]/80 dark:hover:bg-white/[0.03] transition">
                                    <td className="py-2.5 px-3">
                                      <button
                                        onClick={() => openEdit(t)}
                                        className="font-bold text-[#323338] dark:text-white hover:text-[#6161FF] text-left"
                                      >
                                        {t.titre}
                                      </button>
                                      <div className="text-[11px] text-[#676879] flex flex-wrap items-center gap-1.5 mt-0.5">
                                        <span>{t.epic}</span>
                                        {t.school && (
                                          <span className="text-[#00995A] font-semibold inline-flex items-center gap-0.5">
                                            · <Building2 className="w-3 h-3" /> {t.school.nom}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1.5">
                                        <OwnerAvatar name={t.assignee} size="xs" />
                                        <span className="text-[11px] font-medium">{t.assignee || "—"}</span>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <MondayStatusSelect
                                        compact
                                        value={t.statut}
                                        options={TASK_STATUSES}
                                        onChange={(val) => moveTask(t.id, val)}
                                      />
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${PRIO_BADGE[t.priorite] || PRIO_BADGE.P2}`}>
                                        {t.priorite}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <button
                                        onClick={() => openEdit(t)}
                                        className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold ${
                                          overdue
                                            ? "bg-[#E2445C]/15 text-[#E2445C]"
                                            : t.dateDebut || t.echeance
                                            ? "bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF]"
                                            : "bg-[#F6F7FB] dark:bg-[#181B34] text-[#9699A6]"
                                        }`}
                                      >
                                        {t.dateDebut || t.echeance
                                          ? `${fmtShortDate(t.dateDebut)} → ${fmtShortDate(t.echeance)}`
                                          : "+ Planifier"}
                                      </button>
                                    </td>
                                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                                      <div className="flex items-center gap-1">
                                        {dep && dep.preds.length > 0 && (
                                          <span
                                            title={`Dépend de : ${dep.preds.map((p) => p.titre).join(" | ")}`}
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                                              dep.unmetPreds.length > 0
                                                ? "bg-[#E2445C]/15 text-[#E2445C]"
                                                : "bg-[#00C875]/15 text-[#00995A]"
                                            }`}
                                          >
                                            <GitBranch className="w-3 h-3" /> {dep.preds.length} préreq.
                                          </span>
                                        )}
                                        {dep && dep.unlocks.length > 0 && (
                                          <span
                                            title={`Débloque : ${dep.unlocks.map((u) => u.titre).join(" | ")}`}
                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDAB3D]/15 text-[#B86E00] inline-flex items-center gap-0.5"
                                          >
                                            <Zap className="w-3 h-3" /> {dep.unlocks.length}
                                          </span>
                                        )}
                                        {t.bloqueRaison && (
                                          <span
                                            title={t.bloqueRaison}
                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E2445C]/15 text-[#E2445C]"
                                          >
                                            Bloqué
                                          </span>
                                        )}
                                        {!dep?.preds.length && !dep?.unlocks.length && !t.bloqueRaison && (
                                          <span className="text-[#9699A6]">—</span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2.5">
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="range"
                                          min={0}
                                          max={100}
                                          step={5}
                                          value={t.progressionPct}
                                          onChange={(e) => updatePct(t.id, Number(e.target.value))}
                                          className="flex-1 accent-[#6161FF]"
                                        />
                                        <span className="font-mono text-[10px] font-bold w-7 text-right">
                                          {t.progressionPct}%
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-[#676879] hover:text-[#6161FF]">
                                        <Pencil className="w-3.5 h-3.5 inline" />
                                      </button>
                                      <button onClick={() => deleteTask(t.id)} className="p-1.5 rounded-lg text-[#676879] hover:text-[#E2445C]">
                                        <Trash2 className="w-3.5 h-3.5 inline" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== VIEW 2: MONDAY.COM KANBAN BOARD ==================== */}
      {viewMode === "kanban" && (
        <div className="space-y-3">
          <div className="md:hidden flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            {TASK_STATUSES.map((st) => {
              const count = visibleTasks.filter((t) => t.statut === st.id).length;
              const isAct = activeMobileStage === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setMobileStage(st.id)}
                  style={isAct ? { backgroundColor: st.hex, borderColor: st.hex } : undefined}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition ${
                    isAct
                      ? "text-white shadow-sm"
                      : "bg-white dark:bg-[#212542] border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
                  }`}
                >
                  {st.label.replace(" ✓", "")} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {TASK_STATUSES.map((st) => {
              const col = visibleTasks.filter((t) => t.statut === st.id);
              return (
                <div
                  key={st.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const id = e.dataTransfer.getData("taskId");
                    if (id) moveTask(id, st.id);
                  }}
                  className={`${
                    activeMobileStage === st.id ? "block" : "hidden md:block"
                  } rounded-2xl bg-[#ECEFF8]/70 dark:bg-[#1C203D] border border-[#E6E9EF] dark:border-[#30355B] overflow-hidden min-h-[240px] md:min-h-[480px]`}
                >
                  <div
                    style={{ backgroundColor: st.hex }}
                    className="px-3.5 py-2.5 text-white flex items-center justify-between text-xs font-extrabold"
                  >
                    <span>{st.label}</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/20 font-mono text-[11px]">{col.length}</span>
                  </div>

                  <div className="p-2.5 space-y-2.5">
                    {col.map((t) => {
                      const axeMeta = TASK_AXES.find((a) => a.id === t.axe);
                      const dep = depInfoMap.get(t.id);
                      const overdue = t.echeance && t.statut !== "FAIT" && new Date(t.echeance) < new Date();
                      return (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("taskId", t.id)}
                          onClick={() => openEdit(t)}
                          className="p-3 rounded-xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] hover:border-[#6161FF] hover:-translate-y-0.5 hover:shadow-md cursor-pointer space-y-2 shadow-card text-xs transition"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${PRIO_BADGE[t.priorite] || PRIO_BADGE.P2}`}>
                                {t.priorite}
                              </span>
                              <span
                                style={{ backgroundColor: axeMeta?.hex || "#676879" }}
                                className="px-1.5 py-0.5 rounded text-[10px] text-white font-bold"
                              >
                                {axeMeta?.label || t.axe}
                              </span>
                            </div>
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button onClick={() => openEdit(t)} className="text-[#9699A6] hover:text-[#6161FF]">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button onClick={() => deleteTask(t.id)} className="text-[#9699A6] hover:text-[#E2445C]">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="font-bold leading-snug text-[#323338] dark:text-white">{t.titre}</div>

                          {dep?.isBlocked && t.statut !== "FAIT" && (
                            <div className="px-2 py-1 rounded-lg bg-[#E2445C]/10 text-[#E2445C] text-[10px] font-bold inline-flex items-center gap-1 w-full">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {t.bloqueRaison || `Attend ${dep.unmetPreds.length} prérequis`}
                              </span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                            <div className="inline-flex items-center gap-1.5">
                              <OwnerAvatar name={t.assignee} size="xs" />
                              <span className="text-[#676879]">{t.assignee || "—"}</span>
                            </div>
                            {t.echeance && (
                              <span
                                className={`px-1.5 py-0.5 rounded font-mono inline-flex items-center gap-0.5 ${
                                  overdue ? "bg-[#E2445C]/15 text-[#E2445C] font-bold" : "text-[#676879]"
                                }`}
                              >
                                <Calendar className="w-2.5 h-2.5" /> {fmtShortDate(t.echeance)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-[#9699A6]">
                            <span className="inline-flex items-center gap-1">
                              <Flag className="w-3 h-3" /> {t.milestone}
                            </span>
                            {dep && dep.unlocks.length > 0 && (
                              <span className="text-[#B86E00] font-bold">⚡ Débloque {dep.unlocks.length}</span>
                            )}
                          </div>

                          <div onClick={(e) => e.stopPropagation()}>
                            <MondayStatusSelect
                              compact
                              value={t.statut}
                              options={TASK_STATUSES}
                              onChange={(val) => moveTask(t.id, val)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== VIEW 3: ROADMAP GANTT & DEPENDENCIES ==================== */}
      {viewMode === "gantt" && (
        <div className="rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E6E9EF] dark:border-[#30355B] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <h3 className="font-extrabold text-sm text-[#323338] dark:text-white flex items-center gap-2">
                <GanttChart className="w-4 h-4 text-[#6161FF]" /> Roadmap Gantt &amp; Graphe de Dépendances
              </h3>
              <p className="text-[11px] text-[#676879] dark:text-[#9699A6]">
                Ligne rouge = Aujourd&apos;hui · Cliquez sur une tâche pour modifier ses dates ou ses dépendances prérequises.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] font-mono text-[11px] font-bold">
              {depLinksTotal} lien(s) · {blockedTotal} bloquée(s)
            </span>
          </div>

          <div className="overflow-x-auto custom-scroll">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[260px_1fr] border-b border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#1C203D] text-[11px] font-bold text-[#676879]">
                <div className="px-4 py-2.5">Tâche &amp; Dépendances</div>
                <div className="grid grid-cols-6 divide-x divide-[#E6E9EF] dark:divide-[#30355B]">
                  {ganttRange.months.map((m) => (
                    <div key={m.label} className="px-2 py-2.5 text-center uppercase tracking-wider">
                      {m.label}
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#E6E9EF] dark:divide-[#30355B]">
                {visibleTasks.map((t) => {
                  const st = TASK_STATUSES.find((s) => s.id === t.statut);
                  const dep = depInfoMap.get(t.id);
                  const hasDates = Boolean(t.dateDebut || t.echeance);
                  const dStart = t.dateDebut
                    ? new Date(t.dateDebut).getTime()
                    : t.echeance
                    ? new Date(t.echeance).getTime() - 14 * 86400_000
                    : 0;
                  const dEnd = t.echeance
                    ? new Date(t.echeance).getTime()
                    : t.dateDebut
                    ? new Date(t.dateDebut).getTime() + 14 * 86400_000
                    : 0;
                  const leftPct = hasDates
                    ? Math.min(95, Math.max(0, ((dStart - ganttRange.rangeStartMs) / ganttRange.spanMs) * 100))
                    : 0;
                  const rightPct = hasDates
                    ? Math.min(100, Math.max(leftPct + 6, ((dEnd - ganttRange.rangeStartMs) / ganttRange.spanMs) * 100))
                    : 0;

                  return (
                    <div
                      key={t.id}
                      onClick={() => openEdit(t)}
                      className="grid grid-cols-[260px_1fr] items-center hover:bg-[#F6F7FB]/80 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                    >
                      <div className="px-4 py-2.5 border-r border-[#E6E9EF] dark:border-[#30355B] min-w-0 space-y-0.5">
                        <div className="font-bold truncate text-[#323338] dark:text-white flex items-center gap-1.5">
                          <span className={`px-1 py-0.5 rounded text-[9px] font-bold shrink-0 ${PRIO_BADGE[t.priorite] || PRIO_BADGE.P2}`}>
                            {t.priorite}
                          </span>
                          <span className="truncate">{t.titre}</span>
                        </div>
                        <div className="text-[10px] text-[#676879] flex flex-wrap items-center gap-1.5">
                          <span>{t.milestone}</span>
                          {dep && dep.preds.length > 0 && (
                            <span className={dep.unmetPreds.length > 0 ? "text-[#E2445C] font-bold" : "text-[#00995A] font-bold"}>
                              · 🔗 {dep.preds.map((p) => p.titre.slice(0, 14)).join(", ")}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="relative h-12 grid grid-cols-6 divide-x divide-[#E6E9EF]/60 dark:divide-[#30355B]/60">
                        {ganttRange.months.map((m) => (
                          <div key={m.label} />
                        ))}
                        <div
                          style={{ left: `${ganttRange.todayPct}%` }}
                          className="absolute top-0 bottom-0 w-0.5 bg-[#E2445C]/75 pointer-events-none z-10"
                        />
                        {hasDates ? (
                          <div
                            style={{
                              left: `${leftPct}%`,
                              width: `${Math.max(8, rightPct - leftPct)}%`,
                              backgroundColor: dep?.isBlocked && t.statut !== "FAIT" ? "#E2445C" : st?.hex || "#6161FF",
                            }}
                            className="absolute top-2.5 bottom-2.5 rounded-full text-white text-[10px] font-bold px-2.5 flex items-center justify-between gap-1 shadow-sm overflow-hidden"
                          >
                            <span className="truncate">
                              {dep?.isBlocked && t.statut !== "FAIT" ? "⚠ " : ""}
                              {t.progressionPct}%
                            </span>
                            <span className="font-mono text-[9px] opacity-90">{fmtShortDate(t.echeance)}</span>
                          </div>
                        ) : (
                          <div className="absolute inset-0 flex items-center px-3 text-[10px] text-[#9699A6] italic">
                            + Cliquer pour fixer début &amp; échéance
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW 4: WORKLOAD BY OWNER ==================== */}
      {viewMode === "workload" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {workloadByOwner.map(([owner, list]) => {
            const segs = TASK_STATUSES.map((st) => ({
              id: st.id,
              label: st.label,
              hex: st.hex,
              count: list.filter((t) => t.statut === st.id).length,
            }));
            const p0Count = list.filter((t) => t.priorite === "P0" && t.statut !== "FAIT").length;
            const blkCount = list.filter((t) => depInfoMap.get(t.id)?.isBlocked && t.statut !== "FAIT").length;
            return (
              <div
                key={owner}
                className="p-4 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <OwnerAvatar name={owner === "Non assigné" ? "" : owner} size="md" />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm truncate text-[#323338] dark:text-white">{owner}</div>
                      <div className="text-[11px] text-[#676879]">
                        {list.length} tâche(s) · {p0Count} P0 · {blkCount} bloquée(s)
                      </div>
                    </div>
                  </div>
                </div>
                <StatusBatteryBar segments={segs} height="h-2.5" />
                <div className="divide-y divide-[#E6E9EF] dark:divide-[#30355B] max-h-56 overflow-y-auto custom-scroll">
                  {list.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => openEdit(t)}
                      className="w-full py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F6F7FB] dark:hover:bg-white/5 px-1 rounded-lg"
                    >
                      <span className="font-semibold truncate">{t.titre}</span>
                      <span
                        style={{ backgroundColor: TASK_STATUSES.find((s) => s.id === t.statut)?.hex || "#797E93" }}
                        className="px-2 py-0.5 rounded-md text-white text-[10px] font-bold shrink-0"
                      >
                        {t.progressionPct}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== CREATE / EDIT TASK MODAL (WITH DEPENDENCIES & TIMELINE) ==================== */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveTask}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[92dvh] overflow-y-auto custom-scroll p-5 sm:p-6 space-y-4 text-sm shadow-2xl"
          >
            <div className="sm:hidden flex justify-center -mt-1 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E9EF] dark:border-[#23252F]">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6161FF]">
                  Roadmap &amp; Dépendances
                </div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#111827] dark:text-white">
                  {editingId ? "Modifier la Tâche & Dépendances" : "Nouvelle Tâche Roadmap"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl bg-[#F6F7FB] dark:bg-[#1A1C24] hover:bg-[#ECEFF8] dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              required
              placeholder="Titre de la tâche *"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent font-semibold"
            />
            <textarea
              rows={2}
              placeholder="Description et critères d'acceptation..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={axe}
                onChange={(e) => setAxe(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              >
                {TASK_AXES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <select
                value={milestone}
                onChange={(e) => setMilestone(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              >
                {MILESTONES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={priorite}
                onChange={(e) => setPriorite(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent font-bold"
              >
                <option value="P0">P0 · Critique</option>
                <option value="P1">P1 · Haute</option>
                <option value="P2">P2 · Moyenne</option>
              </select>
              <input
                value={epic}
                onChange={(e) => setEpic(e.target.value)}
                placeholder="Épic (ex: Paiement D17)"
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="Responsable (ex: Hatem / Dev)"
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <input
                value={bloqueRaison}
                onChange={(e) => setBloqueRaison(e.target.value)}
                placeholder="Blocage éventuel (laisser vide si OK)"
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <div>
                <label className="text-[11px] text-[#676879] block mb-0.5">Date début (Gantt)</label>
                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#676879] block mb-0.5">Date échéance (Gantt)</label>
                <input
                  type="date"
                  value={echeance}
                  onChange={(e) => setEcheance(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
                />
              </div>
            </div>

            {/* Dependencies Multi-Selector */}
            <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34] border border-[#E6E9EF] dark:border-[#30355B] space-y-2">
              <div className="font-bold text-[#6161FF] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" /> Dépendances (tâches prérequises à terminer avant)
              </div>
              <div className="max-h-32 overflow-y-auto custom-scroll space-y-1">
                {tasks
                  .filter((other) => other.id !== editingId)
                  .map((other) => {
                    const checked = dependsOnList.includes(other.id);
                    return (
                      <label
                        key={other.id}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white dark:hover:bg-[#212542] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setDependsOnList((prev) =>
                                e.target.checked
                                  ? [...prev, other.id]
                                  : prev.filter((id) => id !== other.id)
                              )
                            }
                          />
                          <span className="truncate font-medium">{other.titre}</span>
                        </span>
                        <span
                          style={{ backgroundColor: TASK_STATUSES.find((s) => s.id === other.statut)?.hex || "#797E93" }}
                          className="px-1.5 py-0.5 rounded text-white text-[9px] font-bold shrink-0"
                        >
                          {other.statut}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            {/* Optional Linked Client School */}
            <div className="space-y-1 relative">
              <label className="text-[11px] text-[#676879]">École cliente concernée (optionnel)</label>
              {selectedSchoolName ? (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#00C875]/10 border border-[#00C875]/30">
                  <span className="font-bold text-[#00995A] dark:text-[#00C875]">🏫 {selectedSchoolName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolId("");
                      setSelectedSchoolName("");
                    }}
                    className="text-[#E2445C] font-bold"
                  >
                    Retirer
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={schoolQuery}
                    onChange={(e) => setSchoolQuery(e.target.value)}
                    placeholder="Lier une école impactée..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
                  />
                  {schoolMatches.length > 0 && (
                    <div className="absolute left-0 right-0 top-14 z-20 rounded-xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-xl divide-y divide-[#E6E9EF] dark:divide-[#30355B] max-h-40 overflow-y-auto">
                      {schoolMatches.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSchoolId(s.id);
                            setSelectedSchoolName(s.nom);
                            setSchoolQuery("");
                            setSchoolMatches([]);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#F6F7FB] dark:hover:bg-white/5 flex justify-between"
                        >
                          <span className="font-semibold">{s.nom}</span>
                          <span className="text-[#9699A6]">{s.gouvernorat}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
              <select
                value={debloqueVague}
                onChange={(e) => setDebloqueVague(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              >
                <option value="V1">Débloque Vague 1</option>
                <option value="V2">Débloque Vague 2</option>
                <option value="V3">Débloque Vague 3</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B]"
                >
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white font-bold">
                  {editingId ? "Enregistrer" : "Ajouter"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
