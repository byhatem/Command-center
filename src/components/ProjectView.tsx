"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2, Flag } from "lucide-react";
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
}

export default function ProjectView() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [axeFilter, setAxeFilter] = useState("");
  const [milestoneFilter, setMilestoneFilter] = useState("");
  const [showNew, setShowNew] = useState(false);

  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [axe, setAxe] = useState("APP_EXISTANTE");
  const [epic, setEpic] = useState("App EDUGO");
  const [milestone, setMilestone] = useState("J30_MVP");
  const [priorite, setPriorite] = useState("P1");
  const [debloqueVague, setDebloqueVague] = useState("V1");
  const [toast, setToast] = useState("");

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

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ axe, epic, milestone, titre, description, priorite, debloqueVague }),
    });
    if (res.ok) {
      setShowNew(false);
      setTitre("");
      setDescription("");
      loadTasks();
      notify("Tâche ajoutée à la roadmap !");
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
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Header + Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAxeFilter("")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
              axeFilter === "" ? "bg-slate-900 dark:bg-blue-600 text-white border-transparent" : "border-slate-200 dark:border-slate-800"
            }`}
          >
            Tous les axes ({tasks.length})
          </button>
          {TASK_AXES.map((a) => (
            <button
              key={a.id}
              onClick={() => setAxeFilter(a.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                axeFilter === a.id ? "bg-blue-600 text-white border-blue-600" : "border-slate-200 dark:border-slate-800"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={milestoneFilter}
            onChange={(e) => setMilestoneFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Tous les jalons</option>
            {MILESTONES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowNew(true)}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Nouvelle tâche
          </button>
        </div>
      </div>

      {/* Kanban Board (5 Columns) */}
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
              className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 min-h-[460px]"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
                <span>{st.label}</span>
                <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 font-mono text-[11px]">
                  {col.length}
                </span>
              </div>

              {col.map((t) => {
                const axeMeta = TASK_AXES.find((a) => a.id === t.axe);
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
                      <button onClick={() => deleteTask(t.id)} className="text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-bold leading-snug">{t.titre}</div>
                    {t.description && <p className="text-[11px] text-slate-500 line-clamp-2">{t.description}</p>}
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
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* NEW TASK MODAL */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={createTask}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-3 text-xs"
          >
            <h2 className="text-base font-bold">Nouvelle Tâche Roadmap (Mode Projet)</h2>
            <input
              required
              placeholder="Titre de la tâche / évolution de l'application existante"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <textarea
              rows={3}
              placeholder="Description et critères d'acceptation..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="grid grid-cols-2 gap-2">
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
            </div>
            <div className="flex justify-between items-center pt-2">
              <select value={debloqueVague} onChange={(e) => setDebloqueVague(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="V1">Débloque Vague 1</option>
                <option value="V2">Débloque Vague 2</option>
                <option value="V3">Débloque Vague 3</option>
              </select>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                  Ajouter
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
