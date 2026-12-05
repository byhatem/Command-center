"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Copy,
  Plus,
  CheckCircle2,
  Search,
  Star,
  Pencil,
  Trash2,
  Layers,
  X,
} from "lucide-react";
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
  coursCrees: number;
  exercicesCrees: number;
  redacteur?: string;
  _count?: { chapters: number };
}

interface ChapterItem {
  id: string;
  formationId: string;
  ordre: number;
  titre: string;
  nbCours: number;
  nbExercices: number;
  auteur: string;
  statut: "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE";
  notes: string;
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

  // Chapters Studio Drawer
  const [chapterMod, setChapterMod] = useState<FormationMod | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [chTitre, setChTitre] = useState("");
  const [chCours, setChCours] = useState(2);
  const [chExos, setChExos] = useState(15);
  const [chAuteur, setChAuteur] = useState("");
  const [chStatut, setChStatut] = useState<"A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE">("A_REDIGER");

  // CMS State (Create & Edit)
  const [cmsItems, setCmsItems] = useState<CmsItem[]>([]);
  const [cmsCat, setCmsCat] = useState("");
  const [showCmsModal, setShowCmsModal] = useState(false);
  const [editingCmsId, setEditingCmsId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState<"SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD">("TEMPLATE_EMAIL");
  const [newTag, setNewTag] = useState("Vague 1");
  const [newBody, setNewBody] = useState("");
  const [newPrix, setNewPrix] = useState("");
  const [newFaiblesses, setNewFaiblesses] = useState("");

  const [toast, setToast] = useState("");
  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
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
      setFormations((prev) =>
        prev.map((f) => (f.id === id ? { ...f, ...updated } : f))
      );
      notify("Module CNP mis à jour !");
    }
  }

  async function openChapters(f: FormationMod) {
    setChapterMod(f);
    setChAuteur(f.redacteur || "");
    const res = await fetch(`/api/formations/chapters?formationId=${f.id}`);
    if (res.ok) {
      const d = await res.json();
      setChapters(d.items || []);
    }
  }

  async function addChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!chapterMod || !chTitre.trim()) return;
    const res = await fetch("/api/formations/chapters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        formationId: chapterMod.id,
        ordre: chapters.length + 1,
        titre: chTitre,
        nbCours: Number(chCours),
        nbExercices: Number(chExos),
        auteur: chAuteur,
        statut: chStatut,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setChapters((prev) => [...prev, d.chapter]);
      setChTitre("");
      if (d.parent) {
        setChapterMod((c) => (c ? { ...c, ...d.parent } : null));
        loadFormations();
      }
      notify("Chapitre ajouté !");
    }
  }

  async function updateChapter(id: string, patch: Partial<ChapterItem>) {
    const res = await fetch("/api/formations/chapters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      const d = await res.json();
      setChapters((prev) => prev.map((c) => (c.id === id ? d.chapter : c)));
      if (d.parent) {
        setChapterMod((c) => (c ? { ...c, ...d.parent } : null));
        loadFormations();
      }
    }
  }

  async function deleteChapter(id: string) {
    const res = await fetch(`/api/formations/chapters?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setChapters((prev) => prev.filter((c) => c.id !== id));
      loadFormations();
      notify("Chapitre supprimé.");
    }
  }

  function openNewCms() {
    setEditingCmsId(null);
    setNewTitle("");
    setNewCat("TEMPLATE_EMAIL");
    setNewTag("Vague 1");
    setNewBody("");
    setNewPrix("");
    setNewFaiblesses("");
    setShowCmsModal(true);
  }

  function openEditCms(item: CmsItem) {
    setEditingCmsId(item.id);
    setNewTitle(item.titre);
    setNewCat(item.categorie as "SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD");
    setNewTag(item.cibleTag);
    setNewBody(item.contenu);
    setNewPrix(item.prix || "");
    setNewFaiblesses(item.faiblesses || "");
    setShowCmsModal(true);
  }

  async function saveCms(e: React.FormEvent) {
    e.preventDefault();
    const res = editingCmsId
      ? await fetch("/api/cms", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingCmsId,
            titre: newTitle,
            cibleTag: newTag,
            contenu: newBody,
            prix: newPrix,
            faiblesses: newFaiblesses,
          }),
        })
      : await fetch("/api/cms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categorie: newCat,
            titre: newTitle,
            cibleTag: newTag,
            contenu: newBody,
            prix: newPrix,
            faiblesses: newFaiblesses,
          }),
        });
    if (res.ok) {
      setShowCmsModal(false);
      loadCms();
      notify(editingCmsId ? "Contenu CMS mis à jour !" : "Contenu CMS créé !");
    }
  }

  async function deleteCms(id: string) {
    const res = await fetch(`/api/cms?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      loadCms();
      notify("Contenu CMS supprimé.");
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex w-full sm:w-auto overflow-x-auto no-scrollbar sm:inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-white dark:bg-slate-900">
          <button
            onClick={() => setTab("formations")}
            className={`flex-1 sm:flex-initial justify-center px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
              tab === "formations" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="sm:hidden">201 Manuels CNP</span>
            <span className="hidden sm:inline">Studio Formations (201 Manuels CNP)</span>
          </button>
          <button
            onClick={() => setTab("commercial")}
            className={`flex-1 sm:flex-initial justify-center px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
              tab === "commercial" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="sm:hidden">CMS Commercial</span>
            <span className="hidden sm:inline">CMS Commercial &amp; Battlecards</span>
          </button>
        </div>

        {tab === "commercial" && (
          <button
            onClick={openNewCms}
            className="min-h-[38px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Nouveau Script / Template
          </button>
        )}
      </div>

      {/* TAB 1: FORMATIONS 201 MANUELS CNP */}
      {tab === "formations" && (
        <div className="space-y-3">
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 sm:top-2.5" />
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

          {/* Mobile Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {formations.slice(0, 80).map((f) => (
              <div
                key={f.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <button
                      onClick={() => updateFormation(f.id, { mvpPrioritaire: !f.mvpPrioritaire })}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-slate-50 dark:bg-slate-950 shrink-0"
                      title="Basculer priorité MVP"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          f.mvpPrioritaire ? "fill-amber-500 text-amber-500" : "text-slate-300"
                        }`}
                      />
                    </button>
                    <div className="min-w-0">
                      <div className="font-bold text-sm leading-snug">
                        {f.matiere} <span className="text-slate-400 font-normal">· {f.niveau}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">{f.section}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => openChapters(f)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Layers className="w-3.5 h-3.5" /> {f._count?.chapters || 0} ch.
                  </button>
                </div>

                <div className="text-slate-600 dark:text-slate-300 break-words">
                  {f.titre} <span className="font-mono text-[11px] text-slate-400">({f.nbCoursManuel}c · {f.nbExercicesManuel}ex)</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    defaultValue={f.redacteur || ""}
                    placeholder="Rédacteur..."
                    onBlur={(e) => {
                      if (e.target.value !== (f.redacteur || "")) {
                        updateFormation(f.id, { redacteur: e.target.value });
                      }
                    }}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <select
                    value={f.statut}
                    onChange={(e) => updateFormation(f.id, { statut: e.target.value })}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    {FORMATION_STATUSES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={f.progressionPct}
                    onChange={(e) => updateFormation(f.id, { progressionPct: Number(e.target.value) })}
                    className="flex-1 accent-blue-600 h-2"
                  />
                  <span className="font-mono font-bold w-10 text-right">{f.progressionPct}%</span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Niveau / Section</th>
                    <th className="py-2.5 px-3">Matière &amp; Manuel CNP</th>
                    <th className="py-2.5 px-3">Rédacteur</th>
                    <th className="py-2.5 px-3">Workflow Production</th>
                    <th className="py-2.5 px-3 w-36">Avancement</th>
                    <th className="py-2.5 px-3 text-right">Chapitres &amp; Exos</th>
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
                        <div className="text-[11px] text-slate-500 truncate max-w-[280px]">
                          {f.titre} ({f.nbCoursManuel}c · {f.nbExercicesManuel}ex)
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          defaultValue={f.redacteur || ""}
                          placeholder="Assigner..."
                          onBlur={(e) => {
                            if (e.target.value !== (f.redacteur || "")) {
                              updateFormation(f.id, { redacteur: e.target.value });
                            }
                          }}
                          className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-[11px]"
                        />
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
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => openChapters(f)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600 hover:text-white font-semibold inline-flex items-center gap-1 transition"
                        >
                          <Layers className="w-3 h-3" /> Chapitres ({f._count?.chapters || 0})
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CMS COMMERCIAL & BATTLECARDS (EDITABLE + DELETABLE!) */}
      {tab === "commercial" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "", label: "Tout" },
              { id: "OFFRE", label: "Offres EDUGO" },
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
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditCms(item)}
                        className="text-slate-400 hover:text-blue-500"
                        title="Modifier ce contenu"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteCms(item.id)}
                        className="text-slate-400 hover:text-rose-500"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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

      {/* CHAPTERS & EXERCISES STUDIO MODAL */}
      {chapterMod && (
        <div
          onClick={() => setChapterMod(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-500" /> Découpage Chapitres &amp; Banque d&apos;Exercices
                </h2>
                <p className="text-[11px] text-slate-500">
                  {chapterMod.niveau} · {chapterMod.matiere} — {chapterMod.titre} ({chapterMod.progressionPct}% complété)
                </p>
              </div>
              <button onClick={() => setChapterMod(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {chapters.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-slate-500">
                  Aucun chapitre détaillé pour ce manuel. Ajoutez le Chapitre 1 ci-dessous pour suivre automatiquement la progression.
                </div>
              ) : (
                chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold">
                        Ch. {ch.ordre} — {ch.titre}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {ch.nbCours} cours · {ch.nbExercices} exercices {ch.auteur ? `· Rédacteur : ${ch.auteur}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={ch.statut}
                        onChange={(e) =>
                          updateChapter(ch.id, {
                            statut: e.target.value as "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE",
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                      >
                        <option value="A_REDIGER">À rédiger</option>
                        <option value="EN_COURS">Rédaction</option>
                        <option value="INTERACTIF">Interactif / Quiz</option>
                        <option value="VALIDE">Validé ✓</option>
                      </select>
                      <button onClick={() => deleteChapter(ch.id)} className="text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={addChapter}
              className="p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 space-y-2.5"
            >
              <div className="font-bold text-indigo-700 dark:text-indigo-300">+ Ajouter un Chapitre / Unité</div>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                <input
                  required
                  placeholder="Titre du chapitre (ex: Fonctions numériques)"
                  value={chTitre}
                  onChange={(e) => setChTitre(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  min={0}
                  value={chCours}
                  onChange={(e) => setChCours(Number(e.target.value))}
                  placeholder="Cours"
                  title="Nb cours"
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  min={0}
                  value={chExos}
                  onChange={(e) => setChExos(Number(e.target.value))}
                  placeholder="Exos"
                  title="Nb exercices"
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  placeholder="Auteur"
                  value={chAuteur}
                  onChange={(e) => setChAuteur(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={chStatut}
                  onChange={(e) =>
                    setChStatut(e.target.value as "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE")
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="A_REDIGER">À rédiger</option>
                  <option value="EN_COURS">En cours</option>
                  <option value="INTERACTIF">Interactif</option>
                  <option value="VALIDE">Validé</option>
                </select>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">
                  + Ajouter Chapitre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CMS MODAL */}
      {showCmsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={saveCms}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <h2 className="text-base font-bold">
              {editingCmsId ? "Modifier le Contenu CMS" : "Nouveau Contenu CMS"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                disabled={Boolean(editingCmsId)}
                value={newCat}
                onChange={(e) =>
                  setNewCat(e.target.value as "SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD")
                }
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent disabled:opacity-60"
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
              placeholder="Titre du script / template / battlecard"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <input
              value={newPrix}
              onChange={(e) => setNewPrix(e.target.value)}
              placeholder="Pricing / Tarif (optionnel)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <textarea
              required
              rows={5}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Contenu complet..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <textarea
              rows={2}
              value={newFaiblesses}
              onChange={(e) => setNewFaiblesses(e.target.value)}
              placeholder="Angle gagnant EDUGO / Réponse aux objections (optionnel)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCmsModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                {editingCmsId ? "Enregistrer" : "Créer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
