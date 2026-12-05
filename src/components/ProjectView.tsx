"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  CheckCircle2,
  Flag,
  Kanban,
  GanttChart,
  User,
  Calendar,
  Building2,
  Pencil,
} from "lucide-react";
import { MILESTONES, TASK_AXES, TASK_STATUSES } from "@/lib/constants";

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
  assignee?: string;
  echeance?: string | null;
  schoolId?: string | null;
  school?: { id: string; nom: string; gouvernorat: string } | null;
}

export default function ProjectView() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [viewMode, setViewMode] = useState<"kanban" | "timeline">("kanban");
  const [axeFilter, setAxeFilter] = useState("");
  const [milestoneFilter, setMilestoneFilter] = useState("");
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
  const [echeance, setEcheance] = useState("");
  const [schoolId, setSchoolId] = useState<string>("");
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolMatches, setSchoolMatches] = useState<Array<{ id: string; nom: string; gouvernorat: string }>>([]);
  const [selectedSchoolName, setSelectedSchoolName] = useState("");
  const [mobileStage, setMobileStage] = useState("");
  const [toast, setToast] = useState("");
  const activeMobileStage = mobileStage || TASK_STATUSES[0]?.id || "";

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2000);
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

  function openCreate() {
    setEditingId(null);
    setTitre("");
    setDescription("");
    setAxe("APP_EXISTANTE");
    setEpic("App EDUGO");
    setMilestone("J30_MVP");
    setPriorite("P1");
    setDebloqueVague("V1");
    setAssignee("");
    setEcheance("");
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
    setEcheance(t.echeance ? new Date(t.echeance).toISOString().slice(0, 10) : "");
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
    notify("Statut tâche mis à jour !");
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
      echeance: echeance || null,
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
    await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
    loadTasks();
    notify("Tâche supprimée.");
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Header + Filters + View Switcher */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 sm:pb-0">
          <button
            onClick={() => setAxeFilter("")}
            className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${
              axeFilter === "" ? "bg-slate-900 dark:bg-blue-600 text-white border-transparent" : "border-slate-200 dark:border-slate-800"
            }`}
          >
            Tous ({tasks.length})
          </button>
          {TASK_AXES.map((a) => (
            <button
              key={a.id}
              onClick={() => setAxeFilter(a.id)}
              className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${
                axeFilter === a.id ? "bg-blue-600 text-white border-blue-600" : "border-slate-200 dark:border-slate-800"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full sm:w-auto rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-950 text-xs">
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1 rounded-lg font-semibold inline-flex items-center gap-1 ${
                viewMode === "kanban" ? "bg-white dark:bg-slate-800 text-blue-600 shadow-sm" : "text-slate-500"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              onClick={() => setViewMode("timeline")}
              className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1 rounded-lg font-semibold inline-flex items-center gap-1 ${
                viewMode === "timeline" ? "bg-white dark:bg-slate-800 text-blue-600 shadow-sm" : "text-slate-500"
              }`}
            >
              <GanttChart className="w-3.5 h-3.5" /> Timeline Jalons
            </button>
          </div>
          <select
            value={milestoneFilter}
            onChange={(e) => setMilestoneFilter(e.target.value)}
            className="flex-1 sm:flex-initial min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Tous les jalons</option>
            {MILESTONES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            onClick={openCreate}
            className="min-h-[38px] sm:min-h-0 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Nouvelle tâche
          </button>
        </div>
      </div>

      {/* VIEW 1: KANBAN BOARD */}
      {viewMode === "kanban" && (
        <div className="space-y-3">
          {/* Mobile Stage Selector Tabs (< md) */}
          <div className="md:hidden flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            {TASK_STATUSES.map((st) => {
              const count = tasks.filter((t) => t.statut === st.id).length;
              const isAct = activeMobileStage === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setMobileStage(st.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition ${
                    isAct
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {st.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {TASK_STATUSES.map((st) => {
            const col = tasks.filter((t) => t.statut === st.id);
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
                } rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 min-h-[220px] md:min-h-[460px]`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
                  <span>{st.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 font-mono text-[11px]">
                    {col.length}
                  </span>
                </div>

                {col.map((t) => {
                  const axeMeta = TASK_AXES.find((a) => a.id === t.axe);
                  const overdue = t.echeance && t.statut !== "FAIT" && new Date(t.echeance) < new Date();
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("taskId", t.id)}
                      className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 cursor-grab space-y-2 shadow-sm text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              t.priorite === "P0"
                                ? "bg-rose-500/15 text-rose-600"
                                : t.priorite === "P1"
                                ? "bg-amber-500/15 text-amber-600"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-600"
                            }`}
                          >
                            {t.priorite}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] text-white font-semibold ${axeMeta?.color || "bg-slate-600"}`}>
                            {t.axe === "APP_EXISTANTE" ? "App" : t.axe === "FORMATIONS" ? "CNP" : t.axe === "COMMERCIAL" ? "Ventes" : "Ops"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(t)} className="text-slate-400 hover:text-blue-500">
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button onClick={() => deleteTask(t.id)} className="text-slate-400 hover:text-rose-500">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="font-bold leading-snug">{t.titre}</div>
                      {t.description && <p className="text-[11px] text-slate-500 line-clamp-2">{t.description}</p>}
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        {t.assignee && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 inline-flex items-center gap-0.5">
                            <User className="w-2.5 h-2.5" /> {t.assignee}
                          </span>
                        )}
                        {t.echeance && (
                          <span
                            className={`px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 font-mono ${
                              overdue ? "bg-rose-500/15 text-rose-600 font-bold" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                            }`}
                          >
                            <Calendar className="w-2.5 h-2.5" /> {new Date(t.echeance).toLocaleDateString("fr-TN")}
                          </span>
                        )}
                        {t.school && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 inline-flex items-center gap-0.5 truncate max-w-full">
                            <Building2 className="w-2.5 h-2.5 shrink-0" /> {t.school.nom}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Flag className="w-3 h-3" /> {t.milestone}
                        </span>
                        {t.debloqueVague && <span>Débloque {t.debloqueVague}</span>}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={t.progressionPct}
                          onChange={(e) => updatePct(t.id, Number(e.target.value))}
                          className="flex-1 accent-blue-600"
                        />
                        <span className="font-mono text-[10px] w-7 text-right">{t.progressionPct}%</span>
                      </div>
                      <select
                        aria-label="Déplacer la tâche"
                        value={t.statut}
                        onChange={(e) => moveTask(t.id, e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-semibold"
                      >
                        {TASK_STATUSES.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            → {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* VIEW 2: TIMELINE / ROADMAP JALONS */}
      {viewMode === "timeline" && (
        <div className="space-y-4">
          {MILESTONES.map((m) => {
            const mTasks = tasks.filter((t) => t.milestone === m.id);
            const avg =
              mTasks.length > 0
                ? Math.round(mTasks.reduce((s, t) => s + t.progressionPct, 0) / mTasks.length)
                : 0;
            return (
              <div
                key={m.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Flag className="w-4 h-4 text-blue-500" /> {m.label} ({mTasks.length} tâches)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 w-48">
                    <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${avg}%` }} />
                    </div>
                    <span className="font-mono text-xs font-bold">{avg}%</span>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {mTasks.length === 0 ? (
                    <div className="py-3 text-slate-400">Aucune tâche sur ce jalon.</div>
                  ) : (
                    mTasks.map((t) => (
                      <div key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                              {t.priorite}
                            </span>
                            <span>{t.titre}</span>
                            {t.school && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px]">
                                🏫 {t.school.nom}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {t.epic} {t.assignee ? `· Assigné à ${t.assignee}` : ""}{" "}
                            {t.echeance ? `· Échéance ${new Date(t.echeance).toLocaleDateString("fr-TN")}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 w-64">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${t.progressionPct === 100 ? "bg-emerald-500" : "bg-blue-500"}`}
                              style={{ width: `${t.progressionPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] w-8 text-right">{t.progressionPct}%</span>
                          <button onClick={() => openEdit(t)} className="text-slate-400 hover:text-blue-500">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT TASK MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={saveTask}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <h2 className="text-base font-bold">
              {editingId ? "Modifier la Tâche Roadmap" : "Nouvelle Tâche Roadmap (Mode Projet)"}
            </h2>
            <input
              required
              placeholder="Titre de la tâche / évolution de l'application existante"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <textarea
              rows={2}
              placeholder="Description et critères d'acceptation..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={axe} onChange={(e) => setAxe(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                {TASK_AXES.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
              <select value={milestone} onChange={(e) => setMilestone(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                {MILESTONES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
              <select value={priorite} onChange={(e) => setPriorite(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="P0">P0 · Critique</option>
                <option value="P1">P1 · Haute</option>
                <option value="P2">P2 · Moyenne</option>
              </select>
              <input
                value={epic}
                onChange={(e) => setEpic(e.target.value)}
                placeholder="Épic (ex: Paiement D17)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="Assigné à (ex: Hatem / Dev Front)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                type="date"
                value={echeance}
                onChange={(e) => setEcheance(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>

            {/* Optional Linked Client School */}
            <div className="space-y-1 relative">
              <label className="text-[11px] text-slate-500">École cliente concernée (optionnel)</label>
              {selectedSchoolName ? (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">🏫 {selectedSchoolName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolId("");
                      setSelectedSchoolName("");
                    }}
                    className="text-rose-500 font-bold"
                  >
                    Retirer
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={schoolQuery}
                    onChange={(e) => setSchoolQuery(e.target.value)}
                    placeholder="Lier une école impactée (ex: Lycée Pilote Privé...)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  {schoolMatches.length > 0 && (
                    <div className="absolute left-0 right-0 top-14 z-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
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
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex justify-between"
                        >
                          <span className="font-semibold">{s.nom}</span>
                          <span className="text-slate-400">{s.gouvernorat}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
              <select value={debloqueVague} onChange={(e) => setDebloqueVague(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="V1">Débloque Vague 1</option>
                <option value="V2">Débloque Vague 2</option>
                <option value="V3">Débloque Vague 3</option>
              </select>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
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
