"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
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
  ChevronDown,
  ChevronRight,
  Kanban,
  GanttChart,
  Table2,
  GitBranch,
  AlertTriangle,
  Calendar,
  FolderKanban,
} from "lucide-react";
import {
  CHAPTER_STATUSES,
  FORMATION_STATUSES,
  WORK_PRIORITIES,
} from "@/lib/constants";
import { MondayStatusSelect, OwnerAvatar, StatusBatteryBar } from "./WorkOsUi";

interface ChapterSummary {
  id: string;
  ordre: number;
  titre: string;
  nbCours: number;
  nbExercices: number;
  auteur: string;
  statut: "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE";
  priorite?: string;
  dateCible?: string | null;
  dependDeId?: string | null;
}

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
  relecteur?: string;
  priorite?: string;
  dateDebut?: string | null;
  dateCible?: string | null;
  dependDeId?: string | null;
  bloqueRaison?: string;
  notes?: string;
  _count?: { chapters: number };
  chapters?: ChapterSummary[];
}

interface ChapterItem extends ChapterSummary {
  formationId: string;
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

const GROUP_PALETTE = [
  "#6161FF",
  "#00C875",
  "#A25DDC",
  "#FDAB3D",
  "#0086C0",
  "#E2445C",
  "#FF642E",
  "#00B8A9",
];

function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function fmtShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

export default function CmsFormationsView() {
  const [view, setView] = useState<"board" | "kanban" | "gantt" | "commercial">("board");
  const [formations, setFormations] = useState<FormationMod[]>([]);
  const [mvpOnly, setMvpOnly] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [fQuery, setFQuery] = useState("");
  const [groupBy, setGroupBy] = useState<"niveau" | "matiere" | "statut" | "priorite">("niveau");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [mobileKanbanStatus, setMobileKanbanStatus] = useState<string>("A_PLANIFIER");

  // Mini-Project Drawer (Formation + Chapters Subitems)
  const [projectMod, setProjectMod] = useState<FormationMod | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [chTitre, setChTitre] = useState("");
  const [chCours, setChCours] = useState(2);
  const [chExos, setChExos] = useState(15);
  const [chAuteur, setChAuteur] = useState("");
  const [chStatut, setChStatut] = useState<"A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE">("A_REDIGER");
  const [chDateCible, setChDateCible] = useState("");
  const [chDependDeId, setChDependDeId] = useState("");

  // New CNP Course Modal
  const [showNewMod, setShowNewMod] = useState(false);
  const [nmCycle, setNmCycle] = useState("Primaire");
  const [nmNiveau, setNmNiveau] = useState("6ème année");
  const [nmSection, setNmSection] = useState("Tronc commun");
  const [nmMatiere, setNmMatiere] = useState("");
  const [nmTitre, setNmTitre] = useState("");
  const [nmPriorite, setNmPriorite] = useState<"CRITIQUE" | "HAUTE" | "NORMALE" | "BASSE">("HAUTE");
  const [nmMvp, setNmMvp] = useState(true);
  const [nmRedacteur, setNmRedacteur] = useState("");
  const [nmDateDebut, setNmDateDebut] = useState("");
  const [nmDateCible, setNmDateCible] = useState("");

  // CMS State (Create & Edit & Rich Detail Popup)
  const [cmsItems, setCmsItems] = useState<CmsItem[]>([]);
  const [cmsCat, setCmsCat] = useState("");
  const [selectedCms, setSelectedCms] = useState<CmsItem | null>(null);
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
    if (statusFilter) params.set("statut", statusFilter);
    if (fQuery) params.set("q", fQuery);
    const res = await fetch(`/api/formations?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setFormations(d.items || []);
    }
  }, [mvpOnly, statusFilter, fQuery]);

  const loadCms = useCallback(async () => {
    const res = await fetch(`/api/cms${cmsCat ? `?categorie=${cmsCat}` : ""}`);
    if (res.ok) {
      const d = await res.json();
      setCmsItems(d.items || []);
    }
  }, [cmsCat]);

  useEffect(() => {
    if (view !== "commercial") {
      const t = setTimeout(() => loadFormations(), 120);
      return () => clearTimeout(t);
    } else {
      loadCms();
    }
  }, [view, loadFormations, loadCms]);

  async function updateFormation(id: string, patch: Partial<FormationMod>) {
    setFormations((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    if (projectMod?.id === id) {
      setProjectMod((prev) => (prev ? { ...prev, ...patch } : null));
    }
    const res = await fetch("/api/formations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      const updated = await res.json();
      setFormations((prev) => prev.map((f) => (f.id === id ? { ...f, ...updated } : f)));
      if (projectMod?.id === id) {
        setProjectMod((prev) => (prev ? { ...prev, ...updated } : null));
      }
      notify("Mini-projet CNP mis à jour !");
    }
  }

  async function createFormation(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/formations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cycle: nmCycle,
        niveau: nmNiveau,
        section: nmSection,
        matiere: nmMatiere,
        titre: nmTitre,
        priorite: nmPriorite,
        mvpPrioritaire: nmMvp,
        redacteur: nmRedacteur,
        dateDebut: nmDateDebut || null,
        dateCible: nmDateCible || null,
      }),
    });
    if (res.ok) {
      setShowNewMod(false);
      setNmMatiere("");
      setNmTitre("");
      loadFormations();
      notify("Nouveau mini-projet CNP créé !");
    }
  }

  async function openMiniProject(f: FormationMod) {
    setProjectMod(f);
    setChAuteur(f.redacteur || "");
    setChDependDeId("");
    setChDateCible("");
    const res = await fetch(`/api/formations/chapters?formationId=${f.id}`);
    if (res.ok) {
      const d = await res.json();
      setChapters(d.items || []);
    }
  }

  async function addChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!projectMod || !chTitre.trim()) return;
    const res = await fetch("/api/formations/chapters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        formationId: projectMod.id,
        ordre: chapters.length + 1,
        titre: chTitre,
        nbCours: Number(chCours),
        nbExercices: Number(chExos),
        auteur: chAuteur,
        statut: chStatut,
        dateCible: chDateCible || null,
        dependDeId: chDependDeId || null,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setChapters((prev) => [...prev, d.chapter]);
      setChTitre("");
      setChDependDeId("");
      setChDateCible("");
      if (d.parent) {
        setProjectMod((c) => (c ? { ...c, ...d.parent } : null));
        loadFormations();
      }
      notify("Subitem chapitre ajouté !");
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
        setProjectMod((c) => (c ? { ...c, ...d.parent } : null));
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
      notify(editingCmsId ? "Contenu CMS modifié !" : "Contenu CMS enregistré !");
    }
  }

  async function deleteCms(id: string) {
    if (!confirm("Supprimer ce contenu CMS ?")) return;
    const res = await fetch(`/api/cms?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      loadCms();
      notify("Contenu CMS supprimé.");
    }
  }

  const formationsById = useMemo(() => {
    const map = new Map<string, FormationMod>();
    for (const f of formations) map.set(f.id, f);
    return map;
  }, [formations]);

  // Global status battery stats
  const statusSegments = useMemo(
    () =>
      FORMATION_STATUSES.map((st) => ({
        id: st.id,
        label: st.label,
        hex: st.hex,
        count: formations.filter((f) => f.statut === st.id).length,
      })),
    [formations]
  );

  const avgProgress = useMemo(
    () =>
      formations.length
        ? Math.round(formations.reduce((s, f) => s + f.progressionPct, 0) / formations.length)
        : 0,
    [formations]
  );

  const blockedCount = useMemo(
    () =>
      formations.filter((f) => {
        if (f.bloqueRaison && f.bloqueRaison.trim().length > 0) return true;
        if (f.dependDeId) {
          const dep = formationsById.get(f.dependDeId);
          return dep && dep.statut !== "PUBLIE";
        }
        return false;
      }).length,
    [formations, formationsById]
  );

  // Grouped Board Data
  const groupedBoards = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; color: string; items: FormationMod[] }>();
    formations.slice(0, 100).forEach((f) => {
      let key = f.niveau;
      let label = f.niveau;
      let color = "#6161FF";
      if (groupBy === "matiere") {
        key = f.matiere;
        label = f.matiere;
      } else if (groupBy === "statut") {
        const st = FORMATION_STATUSES.find((s) => s.id === f.statut);
        key = f.statut;
        label = st?.label || f.statut;
        color = st?.hex || "#6161FF";
      } else if (groupBy === "priorite") {
        const pr = WORK_PRIORITIES.find((p) => p.id === (f.priorite || "NORMALE"));
        key = pr?.id || "NORMALE";
        label = `Priorité ${pr?.label || "Moyenne"}`;
        color = pr?.hex || "#579BFC";
      }
      if (!groups.has(key)) {
        const idx = groups.size;
        groups.set(key, {
          key,
          label,
          color: groupBy === "statut" || groupBy === "priorite" ? color : GROUP_PALETTE[idx % GROUP_PALETTE.length],
          items: [],
        });
      }
      groups.get(key)!.items.push(f);
    });
    return Array.from(groups.values());
  }, [formations, groupBy]);

  // Gantt Timeline Window (6 months centered from current month)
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

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-[#181B34] text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-[#6161FF]/40">
          <CheckCircle2 className="w-4 h-4 text-[#00C875]" /> {toast}
        </div>
      )}

      {/* monday.com Board View Switcher + Primary Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex w-full lg:w-auto overflow-x-auto no-scrollbar rounded-xl border border-[#E6E9EF] dark:border-[#30355B] p-1 bg-white dark:bg-[#212542] gap-1 shadow-card">
          {[
            { id: "board", label: "Tableau", full: "Tableau Groupé", Icon: Table2 },
            { id: "kanban", label: "Kanban", full: "Kanban Cours", Icon: Kanban },
            { id: "gantt", label: "Roadmap", full: "Roadmap Gantt", Icon: GanttChart },
            { id: "commercial", label: "CMS", full: "CMS & Battlecards", Icon: FileText },
          ].map(({ id, label, full, Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                onClick={() => setView(id as "board" | "kanban" | "gantt" | "commercial")}
                className={`flex-1 lg:flex-initial justify-center px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition min-h-[38px] ${
                  active
                    ? "bg-[#6161FF] text-white shadow-sm"
                    : "text-[#676879] dark:text-[#9699A6] hover:bg-[#F6F7FB] dark:hover:bg-white/5"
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
          {view === "commercial" ? (
            <button
              onClick={openNewCms}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nouveau Script / Template
            </button>
          ) : (
            <button
              onClick={() => setShowNewMod(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nouveau Mini-Projet CNP
            </button>
          )}
        </div>
      </div>

      {/* ==================== STUDIO CNP MINI-PROJECTS (BOARD / KANBAN / GANTT) ==================== */}
      {view !== "commercial" && (
        <div className="space-y-4">
          {/* monday.com Board Health Summary + Status Battery */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
                <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-semibold">Mini-projets CNP</div>
                <div className="text-xl font-extrabold font-mono mt-0.5 text-[#323338] dark:text-white">
                  {formations.length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
                <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-semibold">Avancement moyen</div>
                <div className="text-xl font-extrabold font-mono mt-0.5 text-[#6161FF]">{avgProgress}%</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
                <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-semibold">Publiés prêts</div>
                <div className="text-xl font-extrabold font-mono mt-0.5 text-[#00C875]">
                  {formations.filter((f) => f.statut === "PUBLIE").length}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34]">
                <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-semibold">Alertes / Dépendances</div>
                <div
                  className={`text-xl font-extrabold font-mono mt-0.5 ${
                    blockedCount > 0 ? "text-[#E2445C]" : "text-[#00C875]"
                  }`}
                >
                  {blockedCount}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#323338] dark:text-white">Batterie de statuts globale</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {statusSegments.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 text-[#676879] dark:text-[#9699A6]">
                      <span style={{ backgroundColor: s.hex }} className="w-2.5 h-2.5 rounded-sm" />
                      <span>{s.label.replace(" ✓", "")}</span>
                      <strong className="font-mono text-[#323338] dark:text-white">{s.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
              <StatusBatteryBar segments={statusSegments} height="h-3" />
            </div>
          </div>

          {/* Filters & Group-by Bar */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card flex flex-wrap items-center gap-2.5 text-xs">
            <div className="relative w-full sm:flex-1 sm:min-w-[210px]">
              <Search className="w-4 h-4 text-[#9699A6] absolute left-3 top-3 sm:top-2.5" />
              <input
                value={fQuery}
                onChange={(e) => setFQuery(e.target.value)}
                placeholder="Rechercher un cours, niveau (6ème, 9ème, Bac), matière..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] text-xs"
              />
            </div>

            <label className="min-h-[38px] inline-flex items-center gap-2 font-bold cursor-pointer px-3 py-1.5 rounded-xl border border-[#FDAB3D]/50 bg-[#FDAB3D]/12 text-[#9E5A00] dark:text-[#FDAB3D]">
              <input type="checkbox" checked={mvpOnly} onChange={(e) => setMvpOnly(e.target.checked)} />
              <Star className="w-3.5 h-3.5 fill-[#FDAB3D] text-[#FDAB3D]" /> Pack MVP Examens
            </label>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] font-semibold"
            >
              <option value="">Tous statuts</option>
              {FORMATION_STATUSES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>

            {view === "board" && (
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">Grouper :</span>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as "niveau" | "matiere" | "statut" | "priorite")}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] font-bold text-[#6161FF]"
                >
                  <option value="niveau">Par Niveau</option>
                  <option value="matiere">Par Matière</option>
                  <option value="statut">Par Statut</option>
                  <option value="priorite">Par Priorité</option>
                </select>
              </div>
            )}
          </div>

          {/* -------- VIEW 1: MONDAY.COM GROUPED BOARD -------- */}
          {view === "board" && (
            <div className="space-y-4">
              {groupedBoards.length === 0 && (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] text-center text-xs text-[#676879]">
                  Aucun manuel trouvé pour ces filtres. Décochez « Pack MVP Examens » pour afficher les 201 manuels CNP.
                </div>
              )}

              {groupedBoards.map((group) => {
                const collapsed = Boolean(collapsedGroups[group.key]);
                const grpSegments = FORMATION_STATUSES.map((st) => ({
                  id: st.id,
                  label: st.label,
                  hex: st.hex,
                  count: group.items.filter((i) => i.statut === st.id).length,
                }));
                const grpAvg = Math.round(
                  group.items.reduce((s, i) => s + i.progressionPct, 0) / Math.max(1, group.items.length)
                );

                return (
                  <div
                    key={group.key}
                    style={{ borderLeftColor: group.color }}
                    className="rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] border-l-4 shadow-card overflow-hidden"
                  >
                    {/* Group Header + Mini Status Battery */}
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E9EF] dark:border-[#30355B] bg-[#FAFBFE] dark:bg-[#1C203D]/60">
                      <button
                        onClick={() =>
                          setCollapsedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                        }
                        className="inline-flex items-center gap-2 font-extrabold text-sm text-left"
                        style={{ color: group.color }}
                      >
                        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        <span>{group.label}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#181B34] text-[#676879] dark:text-[#9699A6] font-mono text-[11px] font-bold">
                          {group.items.length}
                        </span>
                      </button>

                      <div className="flex items-center gap-3 min-w-[160px] flex-1 sm:flex-initial sm:w-56">
                        <StatusBatteryBar segments={grpSegments} height="h-2" />
                        <span className="font-mono text-[11px] font-bold text-[#676879] dark:text-[#9699A6] w-9 text-right">
                          {grpAvg}%
                        </span>
                      </div>
                    </div>

                    {!collapsed && (
                      <>
                        {/* Mobile Cards (< md) */}
                        <div className="md:hidden divide-y divide-[#E6E9EF] dark:divide-[#30355B]">
                          {group.items.map((f) => {
                            const dep = f.dependDeId ? formationsById.get(f.dependDeId) : null;
                            const depBlocked = Boolean(dep && dep.statut !== "PUBLIE");
                            const prio = WORK_PRIORITIES.find((p) => p.id === (f.priorite || "NORMALE")) || WORK_PRIORITIES[2];

                            return (
                              <div key={f.id} className="p-3.5 space-y-2.5 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2 min-w-0">
                                    <button
                                      onClick={() => updateFormation(f.id, { mvpPrioritaire: !f.mvpPrioritaire })}
                                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-[#F6F7FB] dark:bg-[#181B34] shrink-0"
                                    >
                                      <Star
                                        className={`w-4 h-4 ${
                                          f.mvpPrioritaire ? "fill-[#FDAB3D] text-[#FDAB3D]" : "text-[#C3C6D4]"
                                        }`}
                                      />
                                    </button>
                                    <div className="min-w-0" onClick={() => openMiniProject(f)}>
                                      <div className="font-bold text-sm leading-snug text-[#323338] dark:text-white">
                                        {f.matiere}{" "}
                                        <span className="text-[#676879] dark:text-[#9699A6] font-normal">
                                          · {f.niveau}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-[#676879] dark:text-[#9699A6] break-words">
                                        {f.titre} ({f.nbCoursManuel}c · {f.nbExercicesManuel}ex)
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${prio.badgeCls}`}>
                                    {prio.label}
                                  </span>
                                </div>

                                {(depBlocked || f.bloqueRaison) && (
                                  <div className="px-2.5 py-1.5 rounded-lg bg-[#E2445C]/10 border border-[#E2445C]/30 text-[#E2445C] text-[11px] font-semibold flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">
                                      {f.bloqueRaison
                                        ? `Bloqué : ${f.bloqueRaison}`
                                        : `Attend prérequis : ${dep?.matiere} (${dep?.niveau})`}
                                    </span>
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center gap-2">
                                  <MondayStatusSelect
                                    value={f.statut}
                                    options={FORMATION_STATUSES}
                                    onChange={(val) => updateFormation(f.id, { statut: val })}
                                  />
                                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#181B34]">
                                    <OwnerAvatar name={f.redacteur} size="xs" />
                                    <span className="text-[11px] font-semibold truncate max-w-[100px]">
                                      {f.redacteur || "Assigner"}
                                    </span>
                                  </div>
                                  {(f.dateDebut || f.dateCible) && (
                                    <span className="px-2 py-1 rounded-lg bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] font-mono text-[10px] font-bold">
                                      {fmtShortDate(f.dateDebut)} → {fmtShortDate(f.dateCible)}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <div className="flex items-center gap-2 flex-1">
                                    <div className="flex-1 h-2 rounded-full bg-[#E6E9EF] dark:bg-[#30355B] overflow-hidden">
                                      <div
                                        className="h-full rounded-full transition-all"
                                        style={{
                                          width: `${f.progressionPct}%`,
                                          backgroundColor:
                                            FORMATION_STATUSES.find((s) => s.id === f.statut)?.hex || "#6161FF",
                                        }}
                                      />
                                    </div>
                                    <span className="font-mono font-bold text-[11px] w-9 text-right">
                                      {f.progressionPct}%
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => openMiniProject(f)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] font-bold inline-flex items-center gap-1.5 shrink-0"
                                  >
                                    <FolderKanban className="w-3.5 h-3.5" />
                                    Mini-Projet ({f._count?.chapters || 0})
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop monday.com Table + Expandable Subitems (md+) */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-[#E6E9EF] dark:border-[#23252F]">
                              <tr>
                                <th className="py-3 px-3.5 min-w-[270px]">Cours / Manuel CNP</th>
                                <th className="py-3 px-3">Rédacteur</th>
                                <th className="py-3 px-3">Statut</th>
                                <th className="py-3 px-3">Priorité</th>
                                <th className="py-3 px-3">Timeline</th>
                                <th className="py-3 px-3">Dépendance</th>
                                <th className="py-3 px-3 w-36">Avancement</th>
                                <th className="py-3 px-3.5 text-right">Mini-Projet</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E6E9EF] dark:divide-[#30355B]">
                              {group.items.map((f) => {
                                const isExpanded = Boolean(expandedRows[f.id]);
                                const subCount = f._count?.chapters || f.chapters?.length || 0;
                                const dep = f.dependDeId ? formationsById.get(f.dependDeId) : null;
                                const depBlocked = Boolean(dep && dep.statut !== "PUBLIE");

                                return (
                                  <Fragment key={f.id}>
                                    <tr
                                      className="hover:bg-[#F6F7FB]/80 dark:hover:bg-white/[0.03] transition"
                                    >
                                      <td className="py-2.5 px-3">
                                        <div className="flex items-start gap-1.5">
                                          <button
                                            onClick={() =>
                                              setExpandedRows((prev) => ({ ...prev, [f.id]: !prev[f.id] }))
                                            }
                                            className="mt-0.5 p-0.5 rounded hover:bg-[#E6E9EF] dark:hover:bg-[#30355B] text-[#676879]"
                                            title="Déplier les subitems (chapitres)"
                                          >
                                            {isExpanded ? (
                                              <ChevronDown className="w-3.5 h-3.5" />
                                            ) : (
                                              <ChevronRight className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                          <button
                                            onClick={() => updateFormation(f.id, { mvpPrioritaire: !f.mvpPrioritaire })}
                                            className="mt-0.5"
                                            title="Priorité MVP Examens"
                                          >
                                            <Star
                                              className={`w-3.5 h-3.5 ${
                                                f.mvpPrioritaire
                                                  ? "fill-[#FDAB3D] text-[#FDAB3D]"
                                                  : "text-[#C3C6D4]"
                                              }`}
                                            />
                                          </button>
                                          <div className="min-w-0">
                                            <button
                                              onClick={() => openMiniProject(f)}
                                              className="font-bold text-[#323338] dark:text-white hover:text-[#6161FF] text-left leading-snug"
                                            >
                                              {f.matiere} — {f.niveau}
                                            </button>
                                            <div className="text-[11px] text-[#676879] dark:text-[#9699A6] truncate max-w-[260px]">
                                              {f.titre} · {f.section}
                                            </div>
                                          </div>
                                        </div>
                                      </td>

                                      <td className="py-2.5 px-2.5">
                                        <div className="flex items-center gap-1.5">
                                          <OwnerAvatar name={f.redacteur} size="xs" />
                                          <input
                                            defaultValue={f.redacteur || ""}
                                            placeholder="Assigner..."
                                            onBlur={(e) => {
                                              if (e.target.value !== (f.redacteur || "")) {
                                                updateFormation(f.id, { redacteur: e.target.value });
                                              }
                                            }}
                                            className="w-24 px-1.5 py-1 rounded-lg border border-transparent hover:border-[#E6E9EF] dark:hover:border-[#30355B] focus:border-[#6161FF] bg-transparent text-[11px]"
                                          />
                                        </div>
                                      </td>

                                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                                        <MondayStatusSelect
                                          compact
                                          value={f.statut}
                                          options={FORMATION_STATUSES}
                                          onChange={(val) => updateFormation(f.id, { statut: val })}
                                        />
                                      </td>

                                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                                        <MondayStatusSelect
                                          compact
                                          value={f.priorite || "NORMALE"}
                                          options={WORK_PRIORITIES}
                                          onChange={(val) => updateFormation(f.id, { priorite: val })}
                                          ariaLabel="Priorité"
                                        />
                                      </td>

                                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                                        <button
                                          onClick={() => openMiniProject(f)}
                                          className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold transition ${
                                            f.dateDebut || f.dateCible
                                              ? "bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF]"
                                              : "bg-[#F6F7FB] dark:bg-[#181B34] text-[#9699A6] hover:text-[#6161FF]"
                                          }`}
                                        >
                                          {f.dateDebut || f.dateCible
                                            ? `${fmtShortDate(f.dateDebut)} → ${fmtShortDate(f.dateCible)}`
                                            : "+ Planifier"}
                                        </button>
                                      </td>

                                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                                        {dep ? (
                                          <span
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                              depBlocked
                                                ? "bg-[#E2445C]/15 text-[#E2445C]"
                                                : "bg-[#00C875]/15 text-[#00995A]"
                                            }`}
                                            title={`Dépend de : ${dep.matiere} (${dep.niveau})`}
                                          >
                                            <GitBranch className="w-3 h-3" />
                                            {dep.matiere.slice(0, 14)}
                                          </span>
                                        ) : f.bloqueRaison ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E2445C]/15 text-[#E2445C]">
                                            <AlertTriangle className="w-3 h-3" /> Bloqué
                                          </span>
                                        ) : (
                                          <span className="text-[#9699A6] text-[11px]">—</span>
                                        )}
                                      </td>

                                      <td className="py-2.5 px-2.5">
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            step={5}
                                            value={f.progressionPct}
                                            onChange={(e) =>
                                              updateFormation(f.id, { progressionPct: Number(e.target.value) })
                                            }
                                            className="flex-1 accent-[#6161FF]"
                                          />
                                          <span className="font-mono text-[11px] font-bold w-8 text-right">
                                            {f.progressionPct}%
                                          </span>
                                        </div>
                                      </td>

                                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                        <button
                                          onClick={() => openMiniProject(f)}
                                          className="px-2.5 py-1.5 rounded-lg bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] hover:bg-[#6161FF] hover:text-white font-bold inline-flex items-center gap-1 transition"
                                        >
                                          <Layers className="w-3.5 h-3.5" /> {subCount} ch.
                                        </button>
                                      </td>
                                    </tr>

                                    {/* Inline Expandable monday.com Subitems Row */}
                                    {isExpanded && (
                                      <tr className="bg-[#F6F7FB]/80 dark:bg-[#181B34]/70">
                                        <td colSpan={8} className="py-2.5 px-8">
                                          <div className="rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542] p-3 space-y-2">
                                            <div className="flex items-center justify-between text-[11px]">
                                              <span className="font-bold text-[#6161FF] inline-flex items-center gap-1.5">
                                                <Layers className="w-3.5 h-3.5" /> Subitems · Chapitres du cours ({subCount})
                                              </span>
                                              <button
                                                onClick={() => openMiniProject(f)}
                                                className="font-bold text-[#6161FF] hover:underline"
                                              >
                                                + Gérer &amp; ajouter des chapitres →
                                              </button>
                                            </div>
                                            {!f.chapters || f.chapters.length === 0 ? (
                                              <div className="text-[11px] text-[#676879]">
                                                Aucun chapitre découpé. Ouvrez le Mini-Projet pour créer les chapitres et leurs dépendances.
                                              </div>
                                            ) : (
                                              <div className="divide-y divide-[#E6E9EF] dark:divide-[#30355B]">
                                                {f.chapters.map((ch) => {
                                                  const st = CHAPTER_STATUSES.find((s) => s.id === ch.statut);
                                                  return (
                                                    <div
                                                      key={ch.id}
                                                      className="py-1.5 flex items-center justify-between gap-3 text-[11px]"
                                                    >
                                                      <div className="flex items-center gap-2 min-w-0">
                                                        <span className="font-mono text-[#9699A6]">#{ch.ordre}</span>
                                                        <span className="font-semibold truncate">{ch.titre}</span>
                                                        <span className="text-[#9699A6] font-mono">
                                                          ({ch.nbCours}c · {ch.nbExercices}ex)
                                                        </span>
                                                      </div>
                                                      <div className="flex items-center gap-2 shrink-0">
                                                        {ch.dateCible && (
                                                          <span className="font-mono text-[10px] text-[#676879]">
                                                            {fmtShortDate(ch.dateCible)}
                                                          </span>
                                                        )}
                                                        <OwnerAvatar name={ch.auteur} size="xs" />
                                                        <span
                                                          style={{ backgroundColor: st?.hex || "#797E93" }}
                                                          className="px-2 py-0.5 rounded-md text-white font-bold text-[10px]"
                                                        >
                                                          {st?.label || ch.statut}
                                                        </span>
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* -------- VIEW 2: MONDAY.COM KANBAN COURS CNP -------- */}
          {view === "kanban" && (
            <div className="space-y-3">
              <div className="md:hidden flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
                {FORMATION_STATUSES.map((st) => {
                  const cnt = formations.filter((f) => f.statut === st.id).length;
                  const act = mobileKanbanStatus === st.id;
                  return (
                    <button
                      key={st.id}
                      onClick={() => setMobileKanbanStatus(st.id)}
                      style={act ? { backgroundColor: st.hex, borderColor: st.hex } : undefined}
                      className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition ${
                        act
                          ? "text-white shadow-sm"
                          : "bg-white dark:bg-[#212542] border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
                      }`}
                    >
                      {st.label.replace(" ✓", "")} ({cnt})
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                {FORMATION_STATUSES.map((st) => {
                  const col = formations.filter((f) => f.statut === st.id);
                  return (
                    <div
                      key={st.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        const id = e.dataTransfer.getData("formationId");
                        if (id) updateFormation(id, { statut: st.id });
                      }}
                      className={`${
                        mobileKanbanStatus === st.id ? "block" : "hidden md:block"
                      } rounded-2xl bg-[#ECEFF8]/70 dark:bg-[#1C203D] border border-[#E6E9EF] dark:border-[#30355B] overflow-hidden flex flex-col min-h-[240px] md:min-h-[480px]`}
                    >
                      <div
                        style={{ backgroundColor: st.hex }}
                        className="px-3.5 py-2.5 text-white flex items-center justify-between text-xs font-extrabold"
                      >
                        <span>{st.label}</span>
                        <span className="px-2 py-0.5 rounded-full bg-black/20 font-mono text-[11px]">
                          {col.length}
                        </span>
                      </div>

                      <div className="p-2.5 space-y-2.5 flex-1 max-h-[640px] overflow-y-auto custom-scroll">
                        {col.slice(0, 40).map((f) => {
                          const dep = f.dependDeId ? formationsById.get(f.dependDeId) : null;
                          const depBlocked = Boolean(dep && dep.statut !== "PUBLIE");
                          return (
                            <div
                              key={f.id}
                              draggable
                              onDragStart={(e) => e.dataTransfer.setData("formationId", f.id)}
                              onClick={() => openMiniProject(f)}
                              className="p-3 rounded-xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] hover:border-[#6161FF] hover:-translate-y-0.5 hover:shadow-md cursor-pointer space-y-2 shadow-card text-xs transition"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-left leading-snug text-[#323338] dark:text-white group-hover:text-[#6161FF]">
                                  {f.matiere} · {f.niveau}
                                </span>
                                {f.mvpPrioritaire && (
                                  <Star className="w-3.5 h-3.5 fill-[#FDAB3D] text-[#FDAB3D] shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-[#676879] dark:text-[#9699A6] line-clamp-2">
                                {f.titre}
                              </div>
                              {depBlocked && (
                                <div className="text-[10px] font-bold text-[#E2445C] inline-flex items-center gap-1">
                                  <GitBranch className="w-3 h-3" /> Attend {dep?.matiere}
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-1.5">
                                  <OwnerAvatar name={f.redacteur} size="xs" />
                                  <span className="font-mono text-[10px] text-[#676879]">
                                    {f._count?.chapters || 0} ch. · {f.progressionPct}%
                                  </span>
                                </div>
                                <span className="text-[11px] font-bold text-[#6161FF]">
                                  Ouvrir →
                                </span>
                              </div>
                              <div onClick={(e) => e.stopPropagation()}>
                                <MondayStatusSelect
                                  compact
                                  value={f.statut}
                                  options={FORMATION_STATUSES}
                                  onChange={(val) => updateFormation(f.id, { statut: val })}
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

          {/* -------- VIEW 3: ROADMAP GANTT CNP -------- */}
          {view === "gantt" && (
            <div className="rounded-2xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shadow-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E6E9EF] dark:border-[#30355B] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <h3 className="font-extrabold text-sm text-[#323338] dark:text-white flex items-center gap-2">
                    <GanttChart className="w-4 h-4 text-[#6161FF]" /> Roadmap Éditoriale CNP (6 mois)
                  </h3>
                  <p className="text-[11px] text-[#676879] dark:text-[#9699A6]">
                    Visualisez les dates cibles, barres d&apos;avancement et dépendances entre manuels. Cliquez sur un cours pour ajuster ses dates.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] font-mono text-[11px] font-bold">
                  {formations.filter((f) => f.dateDebut || f.dateCible).length} / {formations.length} planifié(s)
                </span>
              </div>

              <div className="overflow-x-auto custom-scroll">
                <div className="min-w-[740px]">
                  {/* Months Header */}
                  <div className="grid grid-cols-[240px_1fr] border-b border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#1C203D] text-[11px] font-bold text-[#676879] dark:text-[#9699A6]">
                    <div className="px-4 py-2.5">Mini-Projet Cours CNP</div>
                    <div className="grid grid-cols-6 divide-x divide-[#E6E9EF] dark:divide-[#30355B]">
                      {ganttRange.months.map((m) => (
                        <div key={m.label} className="px-2 py-2.5 text-center uppercase tracking-wider">
                          {m.label}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Gantt Rows */}
                  <div className="divide-y divide-[#E6E9EF] dark:divide-[#30355B] max-h-[560px] overflow-y-auto custom-scroll">
                    {formations.slice(0, 60).map((f) => {
                      const stMeta = FORMATION_STATUSES.find((s) => s.id === f.statut);
                      const dep = f.dependDeId ? formationsById.get(f.dependDeId) : null;
                      const depBlocked = Boolean(dep && dep.statut !== "PUBLIE");

                      const hasDates = Boolean(f.dateDebut || f.dateCible);
                      const dStart = f.dateDebut
                        ? new Date(f.dateDebut).getTime()
                        : f.dateCible
                        ? new Date(f.dateCible).getTime() - 21 * 86400_000
                        : 0;
                      const dEnd = f.dateCible
                        ? new Date(f.dateCible).getTime()
                        : f.dateDebut
                        ? new Date(f.dateDebut).getTime() + 21 * 86400_000
                        : 0;
                      const leftPct = hasDates
                        ? Math.min(96, Math.max(0, ((dStart - ganttRange.rangeStartMs) / ganttRange.spanMs) * 100))
                        : 0;
                      const rightPct = hasDates
                        ? Math.min(100, Math.max(leftPct + 6, ((dEnd - ganttRange.rangeStartMs) / ganttRange.spanMs) * 100))
                        : 0;

                      return (
                        <div
                          key={f.id}
                          onClick={() => openMiniProject(f)}
                          className="grid grid-cols-[240px_1fr] items-center hover:bg-[#F6F7FB]/80 dark:hover:bg-white/[0.03] cursor-pointer text-xs"
                        >
                          <div className="px-4 py-2.5 border-r border-[#E6E9EF] dark:border-[#30355B] min-w-0">
                            <div className="font-bold truncate text-[#323338] dark:text-white">
                              {f.matiere} · {f.niveau}
                            </div>
                            <div className="text-[10px] text-[#676879] flex items-center gap-1.5 truncate">
                              <span>{f.redacteur || "Non assigné"}</span>
                              {dep && (
                                <span className={depBlocked ? "text-[#E2445C] font-bold" : "text-[#00C875]"}>
                                  · 🔗 {dep.matiere}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="relative h-11 grid grid-cols-6 divide-x divide-[#E6E9EF]/60 dark:divide-[#30355B]/60">
                            {ganttRange.months.map((m) => (
                              <div key={m.label} />
                            ))}
                            {/* Today Marker */}
                            <div
                              style={{ left: `${ganttRange.todayPct}%` }}
                              className="absolute top-0 bottom-0 w-0.5 bg-[#E2445C]/70 pointer-events-none z-10"
                            />
                            {hasDates ? (
                              <div
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${Math.max(7, rightPct - leftPct)}%`,
                                  backgroundColor: stMeta?.hex || "#6161FF",
                                }}
                                className="absolute top-2 bottom-2 rounded-full text-white text-[10px] font-bold px-2.5 flex items-center justify-between gap-1 shadow-sm overflow-hidden"
                              >
                                <span className="truncate">{f.progressionPct}%</span>
                                <span className="font-mono text-[9px] opacity-90 hidden sm:inline">
                                  {fmtShortDate(f.dateCible)}
                                </span>
                              </div>
                            ) : (
                              <div className="absolute inset-0 flex items-center px-3">
                                <span className="text-[10px] text-[#9699A6] italic">
                                  + Cliquer pour planifier les dates sur la roadmap
                                </span>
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
        </div>
      )}

      {/* ==================== VIEW 4: CMS COMMERCIAL & BATTLECARDS ==================== */}
      {view === "commercial" && (
        <div className="space-y-4">
          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 sm:pb-0">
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
                className={`px-3.5 py-2 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 transition ${
                  cmsCat === c.id
                    ? "bg-[#6161FF] text-white border-[#6161FF] shadow-sm"
                    : "bg-white dark:bg-[#212542] border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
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
                onClick={() => setSelectedCms(item)}
                className="group p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] border-l-4 border-l-[#6161FF] hover:border-[#6161FF] hover:-translate-y-0.5 hover:shadow-md shadow-card space-y-2.5 flex flex-col justify-between cursor-pointer transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] text-[10px] font-bold">
                      {item.categorie} · {item.cibleTag}
                    </span>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => openEditCms(item)}
                        className="p-1.5 rounded-lg text-[#676879] hover:text-[#6161FF] hover:bg-[#ECEEFF] dark:hover:bg-white/10"
                        title="Modifier"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteCms(item.id)}
                        className="p-1.5 rounded-lg text-[#676879] hover:text-[#E2445C] hover:bg-[#E2445C]/10"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(item.contenu || item.faiblesses);
                          notify("Copié dans le presse-papiers !");
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F6F7FB] dark:bg-[#17181E] text-xs font-bold text-[#4B4E69] dark:text-[#B0B4C8] hover:text-[#6161FF] inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copier
                      </button>
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-sm text-[#323338] dark:text-white group-hover:text-[#6161FF] transition">
                    {item.titre}
                  </h3>
                  {item.prix && (
                    <div className="text-xs font-mono font-bold text-[#00995A] dark:text-[#00C875]">
                      💰 {item.prix}
                    </div>
                  )}
                  <p className="text-xs text-[#4B4E69] dark:text-[#C5C8DA] whitespace-pre-line leading-relaxed line-clamp-4">
                    {item.contenu}
                  </p>
                  {item.faiblesses && (
                    <div className="p-3 rounded-xl bg-[#FDAB3D]/12 border border-[#FDAB3D]/35 text-[11px] text-[#8A4F00] dark:text-[#FDAB3D] line-clamp-2">
                      <strong>Angle gagnant EDUGO :</strong> {item.faiblesses}
                    </div>
                  )}
                  {item.clientsTn && (
                    <div className="text-[11px] text-[#676879] truncate">
                      <strong>Clients TN :</strong> {item.clientsTn}
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-[#E6E9EF]/70 dark:border-[#23252F] flex items-center justify-between text-[11px] font-bold text-[#6161FF]">
                  <span>Ouvrir la fiche complète</span>
                  <span>→</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== POPUP / BOTTOM SHEET: CMS SCRIPT & BATTLECARD DETAIL ==================== */}
      {selectedCms && (
        <div
          onClick={() => setSelectedCms(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full sm:max-w-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="px-5 py-4 border-b border-[#E6E9EF] dark:border-[#23252F] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] text-[10px] font-bold">
                    {selectedCms.categorie}
                  </span>
                  {selectedCms.cibleTag && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#17181E] text-[#676879] dark:text-[#9699A6] text-[10px] font-semibold">
                      {selectedCms.cibleTag}
                    </span>
                  )}
                </div>
                <h2 className="font-display font-bold text-base sm:text-lg text-[#323338] dark:text-white leading-snug">
                  {selectedCms.titre}
                </h2>
              </div>
              <button
                onClick={() => setSelectedCms(null)}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl hover:bg-[#F6F7FB] dark:hover:bg-white/10 text-[#676879] dark:text-[#9699A6] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto custom-scroll space-y-4 text-xs">
              {selectedCms.prix && (
                <div className="p-3.5 rounded-xl bg-[#00C875]/10 border border-[#00C875]/30 flex items-center justify-between gap-2">
                  <span className="font-bold text-[#008850] dark:text-[#00C875]">Tarification / Offre</span>
                  <span className="font-mono font-extrabold text-sm text-[#008850] dark:text-[#00C875]">
                    {selectedCms.prix}
                  </span>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] whitespace-pre-line leading-relaxed text-[#323338] dark:text-[#E5E7EB]">
                {selectedCms.contenu}
              </div>

              {selectedCms.faiblesses && (
                <div className="p-4 rounded-2xl bg-[#FDAB3D]/12 border border-[#FDAB3D]/35 text-[#8A4F00] dark:text-[#FDAB3D] leading-relaxed">
                  <div className="font-extrabold mb-1">Angle gagnant EDUGO &amp; Réponse objections</div>
                  <div className="whitespace-pre-line">{selectedCms.faiblesses}</div>
                </div>
              )}

              {selectedCms.clientsTn && (
                <div className="p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] text-[#4B4E69] dark:text-[#B0B4C8]">
                  <strong className="text-[#323338] dark:text-white">Références / Clients Tunisie :</strong>{" "}
                  {selectedCms.clientsTn}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#E6E9EF] dark:border-[#23252F] bg-[#FAFBFE] dark:bg-[#0D0E12] flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => {
                  const id = selectedCms.id;
                  setSelectedCms(null);
                  deleteCms(id);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E2445C]/30 text-[#E2445C] hover:bg-[#E2445C]/10 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Supprimer
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const item = selectedCms;
                    setSelectedCms(null);
                    openEditCms(item);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#E6E9EF] dark:border-[#23252F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F6F7FB] dark:hover:bg-white/5"
                >
                  <Pencil className="w-3.5 h-3.5" /> Modifier
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedCms.contenu || selectedCms.faiblesses);
                    notify("Script copié dans le presse-papiers !");
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Copy className="w-3.5 h-3.5" /> Copier le texte
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MINI-PROJECT DRAWER (FORMATION + CHAPTERS SUBITEMS) ==================== */}
      {projectMod && (
        <div
          onClick={() => setProjectMod(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white dark:bg-[#111217] h-full overflow-y-auto custom-scroll p-4 sm:p-6 space-y-5 text-xs shadow-2xl border-l border-[#E6E9EF] dark:border-[#23252F]"
          >
            {/* Sticky Header */}
            <div className="sticky top-0 z-10 bg-white dark:bg-[#111217] py-2 pb-4 border-b border-[#E6E9EF] dark:border-[#23252F] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#4B4BE8] dark:text-[#A5A6FF] font-extrabold">
                    Mini-Projet CNP
                  </span>
                  <span className="font-bold text-[#4B5563] dark:text-[#A1A6B8]">
                    {projectMod.cycle} · {projectMod.niveau} · {projectMod.section}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-1.5 text-[#111827] dark:text-white leading-tight">
                  {projectMod.matiere} — {projectMod.titre}
                </h2>
              </div>
              <button
                onClick={() => setProjectMod(null)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#1A1C24] hover:bg-[#ECEFF8] dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Project Properties Panel (monday.com Item View) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] border-l-4 border-l-[#6161FF] space-y-4">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#6161FF]" />
                1. Propriétés, Dates &amp; Dépendances
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">Statut Mini-Projet</label>
                  <MondayStatusSelect
                    value={projectMod.statut}
                    options={FORMATION_STATUSES}
                    onChange={(val) => updateFormation(projectMod.id, { statut: val })}
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">Priorité</label>
                  <MondayStatusSelect
                    value={projectMod.priorite || "NORMALE"}
                    options={WORK_PRIORITIES}
                    onChange={(val) => updateFormation(projectMod.id, { priorite: val })}
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Avancement ({projectMod.progressionPct}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={projectMod.progressionPct}
                    onChange={(e) => updateFormation(projectMod.id, { progressionPct: Number(e.target.value) })}
                    className="w-full accent-[#6161FF] mt-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">Rédacteur principal</label>
                  <input
                    defaultValue={projectMod.redacteur || ""}
                    onBlur={(e) => updateFormation(projectMod.id, { redacteur: e.target.value })}
                    placeholder="Ex: Prof. Sami / Équipe Pédago"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">Relecteur / QA Professeur</label>
                  <input
                    defaultValue={projectMod.relecteur || ""}
                    onBlur={(e) => updateFormation(projectMod.id, { relecteur: e.target.value })}
                    placeholder="Ex: Inspecteur / Prof. Meriem"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#6161FF]" /> Date de début (Roadmap)
                  </label>
                  <input
                    type="date"
                    defaultValue={toDateInput(projectMod.dateDebut)}
                    onBlur={(e) => updateFormation(projectMod.id, { dateDebut: e.target.value || null })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#6161FF]" /> Date cible publication
                  </label>
                  <input
                    type="date"
                    defaultValue={toDateInput(projectMod.dateCible)}
                    onBlur={(e) => updateFormation(projectMod.id, { dateCible: e.target.value || null })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] flex items-center gap-1.5 mb-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#6161FF]" /> Dépend du manuel CNP (Prérequis)
                  </label>
                  <select
                    value={projectMod.dependDeId || ""}
                    onChange={(e) => updateFormation(projectMod.id, { dependDeId: e.target.value || null })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  >
                    <option value="">Aucune dépendance</option>
                    {formations
                      .filter((other) => other.id !== projectMod.id)
                      .map((other) => (
                        <option key={other.id} value={other.id}>
                          {other.niveau} · {other.matiere} ({other.statut})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#C92A42] dark:text-[#FF6B81] flex items-center gap-1.5 mb-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Blocage éventuel (laisser vide si OK)
                  </label>
                  <input
                    defaultValue={projectMod.bloqueRaison || ""}
                    onBlur={(e) => updateFormation(projectMod.id, { bloqueRaison: e.target.value })}
                    placeholder="Ex: En attente figures SVG / validation prof"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Subitems (Chapters) Battery & List */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sm text-[#323338] dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#6161FF]" /> Subitems · Chapitres &amp; Banque d&apos;Exercices ({chapters.length})
                </h3>
                {chapters.length > 0 && (
                  <div className="w-44">
                    <StatusBatteryBar
                      height="h-2"
                      segments={CHAPTER_STATUSES.map((st) => ({
                        id: st.id,
                        label: st.label,
                        hex: st.hex,
                        count: chapters.filter((c) => c.statut === st.id).length,
                      }))}
                    />
                  </div>
                )}
              </div>

              {chapters.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34] border border-dashed border-[#C3C6D4] dark:border-[#30355B] text-center text-[#676879]">
                  Aucun chapitre découpé. Créez le Chapitre 1 ci-dessous : l&apos;avancement global du manuel sera recalculé automatiquement !
                </div>
              ) : (
                <div className="space-y-2">
                  {chapters.map((ch) => {
                    const depCh = ch.dependDeId ? chapters.find((x) => x.id === ch.dependDeId) : null;
                    const chBlocked = Boolean(depCh && depCh.statut !== "VALIDE");
                    return (
                      <div
                        key={ch.id}
                        className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34] border border-[#E6E9EF] dark:border-[#30355B] space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#323338] dark:text-white">
                              Ch. {ch.ordre} — {ch.titre}
                            </div>
                            <div className="text-[11px] text-[#676879] font-mono flex flex-wrap items-center gap-2 mt-0.5">
                              <span>
                                {ch.nbCours} cours · {ch.nbExercices} exos
                              </span>
                              {ch.auteur && <span>· {ch.auteur}</span>}
                              {ch.dateCible && <span>· Cible {fmtShortDate(ch.dateCible)}</span>}
                            </div>
                            {depCh && (
                              <div
                                className={`text-[10px] font-bold mt-1 inline-flex items-center gap-1 ${
                                  chBlocked ? "text-[#E2445C]" : "text-[#00C875]"
                                }`}
                              >
                                <GitBranch className="w-3 h-3" />
                                {chBlocked
                                  ? `Bloqué : attend Ch. ${depCh.ordre} (${depCh.titre})`
                                  : `Prérequis Ch. ${depCh.ordre} validé ✓`}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <MondayStatusSelect
                              compact
                              value={ch.statut}
                              options={CHAPTER_STATUSES}
                              onChange={(val) =>
                                updateChapter(ch.id, {
                                  statut: val as "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE",
                                })
                              }
                            />
                            <button
                              onClick={() => deleteChapter(ch.id)}
                              className="p-1.5 rounded-lg text-[#9699A6] hover:text-[#E2445C]"
                              title="Supprimer chapitre"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add Chapter Subitem Form */}
              <form
                onSubmit={addChapter}
                className="p-4 rounded-2xl bg-[#ECEEFF]/60 dark:bg-[#6161FF]/10 border border-[#6161FF]/30 space-y-3"
              >
                <div className="font-extrabold text-[#6161FF] flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Ajouter un Subitem (Chapitre / Unité)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                  <input
                    required
                    placeholder="Titre du chapitre (ex: Fonctions numériques)"
                    value={chTitre}
                    onChange={(e) => setChTitre(e.target.value)}
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={chCours}
                    onChange={(e) => setChCours(Number(e.target.value))}
                    placeholder="Cours"
                    title="Nb cours"
                    className="px-2.5 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542] font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    value={chExos}
                    onChange={(e) => setChExos(Number(e.target.value))}
                    placeholder="Exos"
                    title="Nb exercices"
                    className="px-2.5 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542] font-mono"
                  />
                  <input
                    placeholder="Auteur"
                    value={chAuteur}
                    onChange={(e) => setChAuteur(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={chStatut}
                    onChange={(e) =>
                      setChStatut(e.target.value as "A_REDIGER" | "EN_COURS" | "INTERACTIF" | "VALIDE")
                    }
                    className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542] font-semibold"
                  >
                    {CHAPTER_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={chDateCible}
                    onChange={(e) => setChDateCible(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542]"
                  />
                  <select
                    value={chDependDeId}
                    onChange={(e) => setChDependDeId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#212542]"
                  >
                    <option value="">Dépend de : Aucun</option>
                    {chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        Après Ch. {c.ordre} ({c.titre.slice(0, 22)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white font-bold"
                  >
                    + Ajouter Chapitre
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NEW CNP MINI-PROJECT ==================== */}
      {showNewMod && (
        <div
          onClick={() => setShowNewMod(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={createFormation}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <div className="sm:hidden flex justify-center -mt-1 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-[#E6E9EF] dark:border-[#23252F]">
              <h2 className="font-display text-base font-bold">Nouveau Mini-Projet Cours CNP</h2>
              <button type="button" onClick={() => setShowNewMod(false)} className="p-1.5 rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={nmCycle}
                onChange={(e) => setNmCycle(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              >
                <option value="Primaire">Primaire (6ème année)</option>
                <option value="Collège">Collège (7e–9e)</option>
                <option value="Lycée">Lycée (1ère–Bac)</option>
              </select>
              <input
                required
                placeholder="Niveau (ex: 6ème année, 9ème, Bac)"
                value={nmNiveau}
                onChange={(e) => setNmNiveau(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <input
                required
                placeholder="Matière (ex: Mathématiques, Français)"
                value={nmMatiere}
                onChange={(e) => setNmMatiere(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <input
                placeholder="Section (ex: Tronc commun, Bac Maths)"
                value={nmSection}
                onChange={(e) => setNmSection(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
            </div>
            <input
              required
              placeholder="Titre complet du manuel CNP *"
              value={nmTitre}
              onChange={(e) => setNmTitre(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={nmPriorite}
                onChange={(e) => setNmPriorite(e.target.value as "CRITIQUE" | "HAUTE" | "NORMALE" | "BASSE")}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              >
                {WORK_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    Priorité {p.label}
                  </option>
                ))}
              </select>
              <input
                placeholder="Rédacteur assigné"
                value={nmRedacteur}
                onChange={(e) => setNmRedacteur(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
              <div>
                <label className="text-[11px] text-[#676879] block mb-0.5">Date début</label>
                <input
                  type="date"
                  value={nmDateDebut}
                  onChange={(e) => setNmDateDebut(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#676879] block mb-0.5">Date cible</label>
                <input
                  type="date"
                  value={nmDateCible}
                  onChange={(e) => setNmDateCible(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={nmMvp} onChange={(e) => setNmMvp(e.target.checked)} />
              Inclure dans le Pack MVP Prioritaire
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewMod(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B]"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#6161FF] text-white font-bold">
                Créer Mini-Projet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT CMS ==================== */}
      {showCmsModal && (
        <div
          onClick={() => setShowCmsModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveCms}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <div className="sm:hidden flex justify-center -mt-1 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#C3C6D4] dark:bg-[#2F3241]" />
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-[#E6E9EF] dark:border-[#23252F]">
              <h2 className="font-display text-base font-bold">
                {editingCmsId ? "Modifier le Contenu CMS" : "Nouveau Contenu CMS"}
              </h2>
              <button type="button" onClick={() => setShowCmsModal(false)} className="p-1.5 rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                disabled={Boolean(editingCmsId)}
                value={newCat}
                onChange={(e) =>
                  setNewCat(e.target.value as "SCRIPT_APPEL" | "TEMPLATE_EMAIL" | "OFFRE" | "BATTLECARD")
                }
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent disabled:opacity-60"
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
                className="px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
              />
            </div>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titre du script / template / battlecard"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />
            <input
              value={newPrix}
              onChange={(e) => setNewPrix(e.target.value)}
              placeholder="Pricing / Tarif (optionnel)"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />
            <textarea
              required
              rows={5}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Contenu complet..."
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />
            <textarea
              rows={2}
              value={newFaiblesses}
              onChange={(e) => setNewFaiblesses(e.target.value)}
              placeholder="Angle gagnant EDUGO / Réponse aux objections (optionnel)"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-transparent"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCmsModal(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B]"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#6161FF] text-white font-bold">
                {editingCmsId ? "Enregistrer" : "Créer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
