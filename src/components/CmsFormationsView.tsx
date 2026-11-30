"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, FileText, Copy, Plus, CheckCircle2, Search, Star } from "lucide-react";
import { FORMATION_STATUSES } from "@/lib/constants";

interface FormationMod {
  id: string;
  cnpCode: string;
  cycle: string;
  niveau: string;
  section: string;
  matiere: string;
  titre: string;
  nbCoursManuel: number;
  nbExercicesManuel: number;
  pages: number;
  mvpPrioritaire: boolean;
  statut: string;
  progressionPct: number;
}

interface CmsItem {
  id: string;
  categorie: string;
  titre: string;
  cibleTag: string;
  contenu: string;
  prix: string;
  clientsTn: string;
  forces: string;
  faiblesses: string;
  relation: string;
}

export default function CmsFormationsView() {
  const [tab, setTab] = useState<"formations" | "commercial">("formations");
  const [formations, setFormations] = useState<FormationMod[]>([]);
  const [mvpOnly, setMvpOnly] = useState(true);
  const [fQuery, setFQuery] = useState("");

  const [cmsItems, setCmsItems] = useState<CmsItem[]>([]);
  const [cmsCat, setCmsCat] = useState("");
  const [showNewCms, setShowNewCms] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState<"SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD">("TEMPLATE_EMAIL");
  const [newTag, setNewTag] = useState("Vague 1");
  const [newBody, setNewBody] = useState("");

  const [toast, setToast] = useState("");
  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  const loadFormations = useCallback(async () => {
    const params = new URLSearchParams();
    if (mvpOnly) params.set("mvp", "1");
    if (fQuery) params.set("q", fQuery);
    const res = await fetch(`/api/formations?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setFormations(d.items || []);
    }
  }, [mvpOnly, fQuery]);

  const loadCms = useCallback(async () => {
    const res = await fetch(`/api/cms${cmsCat ? `?categorie=${cmsCat}` : ""}`);
    if (res.ok) {
      const d = await res.json();
      setCmsItems(d.items || []);
    }
  }, [cmsCat]);

  useEffect(() => {
    if (tab === "formations") {
      const t = setTimeout(() => loadFormations(), 120);
      return () => clearTimeout(t);
    } else {
      loadCms();
    }
  }, [tab, loadFormations, loadCms]);

  async function updateFormation(id: string, patch: Partial<FormationMod>) {
    setFormations((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    const res = await fetch("/api/formations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      const updated = await res.json();
      setFormations((prev) => prev.map((f) => (f.id === id ? updated : f)));
      notify("Module CNP mis à jour !");
    }
  }

  async function createCms(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categorie: newCat,
        titre: newTitle,
        cibleTag: newTag,
        contenu: newBody,
      }),
    });
    if (res.ok) {
      setShowNewCms(false);
      setNewTitle("");
      setNewBody("");
      loadCms();
      notify("Contenu CMS créé !");
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-white dark:bg-slate-900">
          <button
            onClick={() => setTab("formations")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              tab === "formations" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Studio Formations (201 Manuels CNP)
          </button>
          <button
            onClick={() => setTab("commercial")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              tab === "commercial" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> CMS Commercial &amp; Battlecards
          </button>
        </div>

        {tab === "commercial" && (
          <button
            onClick={() => setShowNewCms(true)}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Nouveau Script / Template
          </button>
        )}
      </div>

      {/* TAB 1: FORMATIONS 201 MANUELS CNP */}
      {tab === "formations" && (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={fQuery}
                onChange={(e) => setFQuery(e.target.value)}
                placeholder="Filtrer par matière, niveau (9ème, Bac), section..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300">
              <input type="checkbox" checked={mvpOnly} onChange={(e) => setMvpOnly(e.target.checked)} />
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> Pack MVP Examens (9ème &amp; Bac STEM)
            </label>
            <span className="text-xs text-slate-500 font-mono">{formations.length} manuel(s)</span>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Niveau / Section</th>
                    <th className="py-2.5 px-3">Matière &amp; Manuel CNP</th>
                    <th className="py-2.5 px-3 text-center">Réf. CNP</th>
                    <th className="py-2.5 px-3">Workflow Production</th>
                    <th className="py-2.5 px-3 w-44">Avancement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {formations.slice(0, 80).map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-bold flex items-center gap-1.5">
                          <button
                            onClick={() => updateFormation(f.id, { mvpPrioritaire: !f.mvpPrioritaire })}
                            title="Basculer priorité MVP"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                f.mvpPrioritaire ? "fill-amber-500 text-amber-500" : "text-slate-300"
                              }`}
                            />
                          </button>
                          {f.niveau}
                        </div>
                        <div className="text-[11px] text-slate-500 pl-5">{f.section}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold">{f.matiere}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[320px]">{f.titre}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {f.nbCoursManuel} cours · {f.nbExercicesManuel} exos
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={f.statut}
                          onChange={(e) => updateFormation(f.id, { statut: e.target.value })}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-semibold"
                        >
                          {FORMATION_STATUSES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={f.progressionPct}
                            onChange={(e) => updateFormation(f.id, { progressionPct: Number(e.target.value) })}
                            className="flex-1 accent-blue-600"
                          />
                          <span className="font-mono text-[11px] w-8 text-right">{f.progressionPct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CMS COMMERCIAL & BATTLECARDS */}
      {tab === "commercial" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "", label: "Tout" },
              { id: "OFFRE", label: "Offres EDUGO (3)" },
              { id: "TEMPLATE_EMAIL", label: "Templates Email" },
              { id: "SCRIPT_APPEL", label: "Scripts d'Appel" },
              { id: "BATTLECARD", label: "Battlecards Concurrence" },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setCmsCat(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  cmsCat === c.id
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-transparent"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cmsItems.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold">
                      {item.categorie} · {item.cibleTag}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(item.contenu || item.faiblesses);
                        notify("Copié dans le presse-papiers !");
                      }}
                      className="text-xs text-slate-400 hover:text-blue-500 inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copier
                    </button>
                  </div>
                  <h3 className="font-bold text-sm">{item.titre}</h3>
                  {item.prix && <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">💰 {item.prix}</div>}
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {item.contenu}
                  </p>
                  {item.faiblesses && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-800 dark:text-amber-300">
                      <strong>Angle gagnant EDUGO :</strong> {item.faiblesses}
                    </div>
                  )}
                  {item.clientsTn && (
                    <div className="text-[11px] text-slate-500">
                      <strong>Clients TN :</strong> {item.clientsTn}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NEW CMS MODAL */}
      {showNewCms && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={createCms}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-3 text-xs"
          >
            <h2 className="text-base font-bold">Nouveau Contenu CMS</h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as "SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD")}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="TEMPLATE_EMAIL">Template Email</option>
                <option value="SCRIPT_APPEL">Script d&apos;Appel</option>
                <option value="OFFRE">Offre Commerciale</option>
                <option value="BATTLECARD">Battlecard Concurrent</option>
              </select>
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Tag cible (ex: Vague 1)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titre du script / template"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <textarea
              required
              rows={6}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Contenu (variables utilisables : {{directeur}}, {{ecole}}, {{plateforme}})"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewCms(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
