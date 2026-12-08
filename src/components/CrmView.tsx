"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  List,
  Kanban,
  MapPin,
  X,
  Phone,
  Mail,
  Globe,
  Plus,
  FileText,
  Save,
  CheckCircle2,
  MessageCircle,
  Download,
  Users,
  Rocket,
  Trash2,
  Inbox,
  Upload,
  Paperclip,
  Clock,
} from "lucide-react";
import { FUNNEL_STAGES, GOVERNORATES, formatTndClient } from "@/lib/constants";
import { MondayStatusSelect, StatusBatteryBar } from "./WorkOsUi";
import GoogleMapTunisia, { type GoogleMapPin } from "./GoogleMapTunisia";

export interface SchoolItem {
  id: string;
  nom: string;
  nomArabe: string;
  groupeScolaire: string;
  segmentCible: string;
  vague: string;
  tagProgramme: string;
  cycleSecondaire: string;
  plateformeEleve: string;
  plateformeDetail: string;
  region: string;
  gouvernorat: string;
  delegation: string;
  adresse: string;
  latitude: number;
  longitude: number;
  telephone: string;
  email: string;
  siteWeb: string;
  directeurFondateur: string;
  matriculeFiscalClient: string;
  nbElevesNum: number;
  prioriteProspection: string;
  commentaires: string;
  stage: string;
  offreCible: string;
  montantEstimeMillimes: number;
  probabilite: number;
  prochainRappel: string | null;
  assignedTo?: string;
}

interface SchoolDetail extends SchoolItem {
  contratDebut?: string | null;
  contratFin?: string | null;
  renouvellementAuto?: boolean;
  documents?: Array<{
    id: string;
    titre: string;
    categorie: string;
    fileName: string;
    mimeType: string;
    dataUrl: string;
    sizeBytes: number;
    createdAt: string;
  }>;
  contacts?: Array<{
    id: string;
    nomComplet: string;
    role: string;
    telephone: string;
    email: string;
    decideur: boolean;
  }>;
  onboardingSteps?: Array<{
    id: string;
    ordre: number;
    titre: string;
    description: string;
    terminee: boolean;
  }>;
  activities: Array<{
    id: string;
    type: string;
    titre: string;
    contenu: string;
    dateRappel: string | null;
    createdAt: string;
  }>;
  appointments?: Array<{
    id: string;
    titre: string;
    type: string;
    statut: string;
    dateDebut: string;
    dureeMin: number;
    lieuOuLien: string;
  }>;
  invoices: Array<{
    id: string;
    numero: string;
    type: string;
    statut: string;
    netAPayerMillimes: number;
  }>;
}

export default function CrmView({
  onCreateInvoiceForSchool,
  onBookAppointmentForSchool,
  initialSelectedId,
}: {
  onCreateInvoiceForSchool: (school: SchoolItem) => void;
  onBookAppointmentForSchool: (school: SchoolItem) => void;
  initialSelectedId?: string | null;
}) {
  const [subView, setSubView] = useState<"list" | "kanban" | "map" | "inbox">("list");
  const [mapFocusId, setMapFocusId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [vague, setVague] = useState("");
  const [gov, setGov] = useState("");
  const [plat, setPlat] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<SchoolItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const crmMapPins = useMemo(
    () =>
      items.map(
        (s): GoogleMapPin => ({
          id: s.id,
          lat: s.latitude,
          lng: s.longitude,
          title: s.nom,
          subtitle: `${s.gouvernorat} · ${s.delegation} · ${s.cycleSecondaire}`,
          badge: `${s.id} · ${s.vague} · ${FUNNEL_STAGES.find((st) => st.id === s.stage)?.label || s.stage}`,
          valueLabel: formatTndClient(s.montantEstimeMillimes),
          color:
            s.stage === "SIGNE"
              ? "#00C875"
              : s.vague === "V1"
              ? "#6161FF"
              : s.vague === "V2"
              ? "#0EA5E9"
              : "#FDAB3D",
          radius: s.stage === "SIGNE" ? 8 : s.vague === "V1" ? 7 : 5.5,
          addressQuery: `${s.nom}, ${s.delegation}, ${s.gouvernorat}, Tunisie`,
        })
      ),
    [items]
  );

  // Bulk selection & actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkVague, setBulkVague] = useState("");
  const [bulkStage, setBulkStage] = useState("");
  const [bulkAssignee, setBulkAssignee] = useState("");

  // Commercial Inbox (due reminders & stale deals)
  const [inboxData, setInboxData] = useState<{
    dueSchools: Array<{ id: string; nom: string; gouvernorat: string; vague: string; stage: string; telephone: string; prochainRappel: string; montantEstimeMillimes: number }>;
    pendingActivities: Array<{ id: string; type: string; titre: string; dateRappel: string; school: { id: string; nom: string; gouvernorat: string; telephone: string } }>;
    staleDeals: Array<{ id: string; nom: string; gouvernorat: string; vague: string; stage: string; montantEstimeMillimes: number; updatedAt: string }>;
  }>({ dueSchools: [], pendingActivities: [], staleDeals: [] });

  // CSV Import Modal
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);
  const [importingCsv, setImportingCsv] = useState(false);

  // School Document Attachment Upload
  const [docTitre, setDocTitre] = useState("");
  const [docCat, setDocCat] = useState<"CONVENTION" | "BON_COMMANDE" | "ATTESTATION_TVA" | "RIB" | "AUTRE">("CONVENTION");

  const [selected, setSelected] = useState<SchoolDetail | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  // New Activity form state
  const [actType, setActType] = useState("APPEL");
  const [actTitre, setActTitre] = useState("");
  const [actContenu, setActContenu] = useState("");
  const [actRappel, setActRappel] = useState("");

  // New Contact & New School modals
  const [cNom, setCNom] = useState("");
  const [cRole, setCRole] = useState("Directeur Pédagogique");
  const [cTel, setCTel] = useState("");
  const [cMail, setCMail] = useState("");
  const [showNewSchool, setShowNewSchool] = useState(false);
  const [nsNom, setNsNom] = useState("");
  const [nsGov, setNsGov] = useState("Tunis");
  const [nsDel, setNsDel] = useState("");
  const [nsDir, setNsDir] = useState("");
  const [nsTel, setNsTel] = useState("");
  const [nsMail, setNsMail] = useState("");
  const [nsVague, setNsVague] = useState<"V1" | "V2" | "V3">("V1");

  function buildWhatsAppUrl(s: SchoolItem): string | null {
    if (!s.telephone || s.telephone.toLowerCase().startsWith("non")) return null;
    const first = s.telephone.split(/[\/;]/)[0];
    const digits = first.replace(/\D/g, "");
    if (digits.length < 8) return null;
    const intl = digits.startsWith("216") ? digits : `216${digits.slice(-8)}`;
    const dir = s.directeurFondateur && !s.directeurFondateur.startsWith("Non") ? s.directeurFondateur.split(";")[0].trim() : "Direction";
    const msg =
      s.vague === "V2"
        ? `Bonjour ${dir}, je suis le fondateur d'EDUGO (plateforme LMS interactive 100 % programme tunisien 7e–Bac). Nous équipons ${s.nom} gratuitement (0 DT école + 15% rétrocession) avec cours & exercices CNP auto-corrigés. Seriez-vous disponible 10 min cette semaine pour une rapide démo ?`
        : `Bonjour ${dir}, je suis le fondateur d'EDUGO. Nous accompagnons les collèges & lycées privés tunisiens avec une couche LMS interactive 100 % CNP (cours + exercices auto-corrigés, compatible ${s.plateformeEleve === "Oui" ? "avec votre portail actuel" : "sans migration lourde"}). Puis-je vous présenter une démo de 15 min pour ${s.nom} ?`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
  }

  function buildMailtoUrl(s: SchoolItem): string | null {
    if (!s.email || s.email.toLowerCase().startsWith("non")) return null;
    const to = s.email.split(";")[0].trim();
    const subject = `EDUGO — Plateforme LMS Interactive 100 % Programme Tunisien pour ${s.nom}`;
    const body = `Bonjour,\n\nJe souhaite vous présenter EDUGO, la plateforme SaaS LMS interactive alignée sur les 201 manuels officiels CNP (Collège & Lycée), déployable en 48h pour ${s.nom}.\n\nSeriez-vous disponible pour une démonstration de 15 minutes cette semaine ?\n\nBien cordialement,\nEDUGO Tunisie`;
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function exportFilteredCsv() {
    if (!items.length) return;
    const headers = ["ID", "Nom", "Nom Arabe", "Vague", "Segment", "Stage", "Gouvernorat", "Directeur", "Telephone", "Email", "Plateforme", "Valeur TND"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [headers.join(";")];
    for (const s of items) {
      rows.push([s.id, s.nom, s.nomArabe, s.vague, s.segmentCible, s.stage, s.gouvernorat, s.directeurFondateur, s.telephone, s.email, s.plateformeDetail, Math.round(s.montantEstimeMillimes / 1000)].map(esc).join(";"));
    }
    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edugo_crm_filtre_${items.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export CSV généré (${items.length} écoles)`);
  }

  async function createNewSchool(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/schools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom: nsNom,
        gouvernorat: nsGov,
        delegation: nsDel || nsGov,
        directeurFondateur: nsDir || "Non communiqué",
        telephone: nsTel || "Non communiqué",
        email: nsMail || "Non communiqué",
        vague: nsVague,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setShowNewSchool(false);
      setNsNom("");
      setNsDel("");
      setNsDir("");
      setNsTel("");
      setNsMail("");
      showToast(`École ${created.id} ajoutée !`);
      fetchSchools();
    }
  }

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !cNom.trim()) return;
    const res = await fetch(`/api/schools/${selected.id}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nomComplet: cNom, role: cRole, telephone: cTel, email: cMail, decideur: true }),
    });
    if (res.ok) {
      setCNom("");
      setCTel("");
      setCMail("");
      openDetail(selected.id);
      showToast("Contact ajouté !");
    }
  }

  async function startOnboarding(schoolId: string) {
    const res = await fetch(`/api/schools/${schoolId}/onboarding`, { method: "POST" });
    if (res.ok) {
      openDetail(schoolId);
      showToast("Checklist Onboarding 48h démarrée !");
    }
  }

  async function toggleOnboardingStep(stepId: string, terminee: boolean) {
    if (!selected) return;
    const res = await fetch(`/api/schools/${selected.id}/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepId, terminee }),
    });
    if (res.ok) openDetail(selected.id);
  }

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  };

  const fetchSchools = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (vague) params.set("vague", vague);
    if (gov) params.set("gov", gov);
    if (plat) params.set("plat", plat);
    if (stageFilter) params.set("stage", stageFilter);
    params.set("limit", subView === "list" ? "40" : "660");
    params.set("page", subView === "list" ? String(page) : "1");
    const res = await fetch(`/api/schools?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
      setTotal(d.total || 0);
    }
    setLoading(false);
  }, [q, vague, gov, plat, stageFilter, subView, page]);

  useEffect(() => {
    const t = setTimeout(() => fetchSchools(), 150);
    return () => clearTimeout(t);
  }, [fetchSchools]);

  const openDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/schools/${id}`);
    if (res.ok) {
      setSelected(await res.json());
    }
  }, []);

  useEffect(() => {
    if (initialSelectedId) openDetail(initialSelectedId);
  }, [initialSelectedId, openDetail]);

  // Optimistic UI stage transition (60 FPS Kanban / List)
  async function moveStage(schoolId: string, newStage: string) {
    const stInfo = FUNNEL_STAGES.find((s) => s.id === newStage);
    setItems((prev) =>
      prev.map((s) =>
        s.id === schoolId ? { ...s, stage: newStage, probabilite: stInfo?.prob ?? s.probabilite } : s
      )
    );
    if (selected?.id === schoolId) {
      setSelected((prev) => (prev ? { ...prev, stage: newStage, probabilite: stInfo?.prob ?? prev.probabilite } : null));
    }
    const res = await fetch(`/api/schools/${schoolId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: newStage }),
    });
    if (res.ok) showToast(`Étape mise à jour → ${stInfo?.label}`);
  }

  const fetchInbox = useCallback(async () => {
    const res = await fetch("/api/schools/inbox");
    if (res.ok) setInboxData(await res.json());
  }, []);

  useEffect(() => {
    fetchInbox();
  }, [fetchInbox]);

  async function applyBulkAction() {
    if (selectedIds.length === 0) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = { ids: selectedIds };
    if (bulkVague) body.vague = bulkVague;
    if (bulkStage) body.stage = bulkStage;
    if (bulkAssignee.trim()) body.assignedTo = bulkAssignee.trim();
    const res = await fetch("/api/schools/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const d = await res.json();
      setSelectedIds([]);
      setBulkVague("");
      setBulkStage("");
      setBulkAssignee("");
      showToast(`${d.count} école(s) mise(s) à jour en lot !`);
      fetchSchools();
    }
  }

  function parseCsvFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "").replace(/^\uFEFF/, "");
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return;
      const sep = lines[0].includes(";") ? ";" : ",";
      const headers = lines[0].split(sep).map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());
      const parsed: Array<Record<string, string>> = [];
      for (const line of lines.slice(1)) {
        const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] || "";
        });
        if (obj.nom || obj.name || obj.ecole) {
          parsed.push({
            id: obj.id || "",
            nom: obj.nom || obj.name || obj.ecole || "",
            gouvernorat: obj.gouvernorat || obj.gov || "",
            delegation: obj.delegation || obj.ville || "",
            directeurFondateur: obj.directeur || obj.directeurfondateur || "",
            telephone: obj.telephone || obj.tel || obj.phone || "",
            email: obj.email || obj.mail || "",
            matriculeFiscalClient: obj.mf || obj.matriculefiscal || obj.matricule_fiscal || "",
            vague: obj.vague || "",
          });
        }
      }
      setCsvRows(parsed);
    };
    reader.readAsText(file);
  }

  async function runCsvImport() {
    if (!csvRows.length) return;
    setImportingCsv(true);
    const payload = csvRows.map((r) => ({
      id: r.id || undefined,
      nom: r.nom,
      gouvernorat: r.gouvernorat || undefined,
      delegation: r.delegation || undefined,
      directeurFondateur: r.directeurFondateur || undefined,
      telephone: r.telephone || undefined,
      email: r.email || undefined,
      matriculeFiscalClient: r.matriculeFiscalClient || undefined,
      vague: ["V1", "V2", "V3"].includes(r.vague) ? r.vague : undefined,
    }));
    const res = await fetch("/api/schools/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: payload }),
    });
    setImportingCsv(false);
    if (res.ok) {
      const d = await res.json();
      setShowCsvImport(false);
      setCsvRows([]);
      showToast(`Import CSV terminé : ${d.updated} enrichie(s), ${d.created} créée(s) !`);
      fetchSchools();
    }
  }

  async function uploadSchoolDoc(file: File) {
    if (!selected) return;
    if (file.size > 2_000_000) {
      showToast("Fichier trop volumineux (max 2 Mo)");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await fetch(`/api/schools/${selected.id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: docTitre.trim() || file.name,
          categorie: docCat,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          dataUrl: String(reader.result || ""),
          sizeBytes: file.size,
        }),
      });
      if (res.ok) {
        setDocTitre("");
        openDetail(selected.id);
        showToast("Pièce jointe ajoutée à la fiche !");
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveSelected() {
    if (!selected) return;
    setSaving(true);
    const res = await fetch(`/api/schools/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stage: selected.stage,
        vague: selected.vague,
        offreCible: selected.offreCible,
        montantEstimeMillimes: Number(selected.montantEstimeMillimes),
        telephone: selected.telephone,
        email: selected.email,
        siteWeb: selected.siteWeb,
        directeurFondateur: selected.directeurFondateur,
        matriculeFiscalClient: selected.matriculeFiscalClient,
        adresse: selected.adresse,
        nbElevesNum: Number(selected.nbElevesNum),
        prioriteProspection: selected.prioriteProspection,
        commentaires: selected.commentaires,
        prochainRappel: selected.prochainRappel,
        assignedTo: selected.assignedTo || "",
      }),
    });
    setSaving(false);
    if (res.ok) {
      showToast("Fiche établissement enregistrée !");
      fetchSchools();
      fetchInbox();
    }
  }

  async function addActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !actTitre.trim()) return;
    const res = await fetch(`/api/schools/${selected.id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: actType,
        titre: actTitre,
        contenu: actContenu,
        dateRappel: actRappel || null,
      }),
    });
    if (res.ok) {
      setActTitre("");
      setActContenu("");
      setActRappel("");
      openDetail(selected.id);
      showToast("Activité enregistrée !");
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Filter Bar & Sub-view switcher */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 sm:pb-0">
            {[
              { id: "", label: "Toutes (660)", fullLabel: "Toutes les vagues (660)" },
              { id: "V1", label: "V1 · 170", fullLabel: "Vague 1 · Prioritaires (170)" },
              { id: "V2", label: "V2 · 461", fullLabel: "Vague 2 · Expansion 0 DT (461)" },
              { id: "V3", label: "V3 · 29", fullLabel: "Vague 3 · Hors CNP (29)" },
            ].map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  setVague(w.id);
                  setPage(1);
                }}
                className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition ${
                  vague === w.id
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                }`}
              >
                <span className="sm:hidden">{w.label}</span>
                <span className="hidden sm:inline">{w.fullLabel}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowCsvImport(true)}
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> Importer CSV
            </button>
            <button
              onClick={exportFilteredCsv}
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Exporter
            </button>
            <button
              onClick={() => setShowNewSchool(true)}
              className="min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Nouvelle École
            </button>
            <div className="flex w-full sm:w-auto overflow-x-auto no-scrollbar sm:inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-950">
              {[
                { id: "list", label: "Liste", Icon: List },
                { id: "kanban", label: "Kanban", Icon: Kanban },
                { id: "map", label: "Carte", Icon: MapPin },
                {
                  id: "inbox",
                  label: `Inbox (${inboxData.dueSchools.length + inboxData.pendingActivities.length})`,
                  Icon: Inbox,
                },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setSubView(id as "list" | "kanban" | "map" | "inbox");
                    if (id === "inbox") fetchInbox();
                  }}
                  className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                    subView === id
                      ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <StatusBatteryBar
            height="h-2"
            segments={FUNNEL_STAGES.map((st) => ({
              id: st.id,
              label: st.label,
              hex: st.hex,
              count: items.filter((i) => i.stage === st.id).length,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Rechercher école (FR ou عربي), directeur, PRONOTE, ville..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={gov}
            onChange={(e) => {
              setGov(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Tous gouvernorats (24)</option>
            {GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Toutes étapes tunnel</option>
            {FUNNEL_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={plat}
            onChange={(e) => {
              setPlat(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="">Plateforme : Toutes</option>
            <option value="Oui">💻 Déjà équipée</option>
            <option value="Non">○ Sans plateforme</option>
          </select>
        </div>
      </div>

      {/* 1. LIST VIEW */}
      {subView === "list" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {selectedIds.length > 0 && (
            <div className="px-4 py-2.5 bg-blue-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">{selectedIds.length} école(s) sélectionnée(s)</span>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkVague}
                  onChange={(e) => setBulkVague(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-white/15 border border-white/25 text-white text-xs"
                >
                  <option value="" className="text-slate-900">Vague...</option>
                  <option value="V1" className="text-slate-900">Vague 1</option>
                  <option value="V2" className="text-slate-900">Vague 2</option>
                  <option value="V3" className="text-slate-900">Vague 3</option>
                </select>
                <select
                  value={bulkStage}
                  onChange={(e) => setBulkStage(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-white/15 border border-white/25 text-white text-xs"
                >
                  <option value="" className="text-slate-900">Étape tunnel...</option>
                  {FUNNEL_STAGES.map((st) => (
                    <option key={st.id} value={st.id} className="text-slate-900">
                      {st.label}
                    </option>
                  ))}
                </select>
                <input
                  value={bulkAssignee}
                  onChange={(e) => setBulkAssignee(e.target.value)}
                  placeholder="Assigner à (nom)"
                  className="px-2 py-1 rounded-lg bg-white/15 border border-white/25 placeholder:text-blue-100 text-white text-xs w-36"
                />
                <button
                  onClick={applyBulkAction}
                  className="px-3 py-1 rounded-lg bg-white text-blue-700 font-bold hover:bg-blue-50"
                >
                  Appliquer au lot
                </button>
                <button onClick={() => setSelectedIds([])} className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20">
                  Annuler
                </button>
              </div>
            </div>
          )}

          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#23252F] flex items-center justify-between text-sm text-[#323338] dark:text-[#E5E7EB]">
            <span className="font-semibold">
              <strong className="font-extrabold text-[#111827] dark:text-white">{total}</strong> établissement(s) trouvé(s)
            </span>
            <div className="flex items-center gap-2 text-xs font-bold">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B2E3B] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-40"
              >
                Précédent
              </button>
              <span className="font-mono font-bold">
                Page {page} / {Math.max(1, Math.ceil(total / 40))}
              </span>
              <button
                disabled={page * 40 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B2E3B] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-40"
              >
                Suivant
              </button>
            </div>
          </div>

          {/* Mobile Prospect Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">Chargement des prospects...</div>
            ) : (
              items.map((s) => {
                const waUrl = buildWhatsAppUrl(s);
                const hasPhone = s.telephone && s.telephone !== "Non communiqué";
                return (
                  <div key={s.id} className="p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            )
                          }
                          className="w-4 h-4 shrink-0"
                        />
                        <span className="font-mono text-[11px] text-slate-400">{s.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.vague === "V1"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : s.vague === "V2"
                              ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {s.vague}
                        </span>
                      </div>
                      <div className="font-mono text-right shrink-0">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatTndClient(s.montantEstimeMillimes)}
                        </span>
                      </div>
                    </div>

                    <div onClick={() => openDetail(s.id)} className="cursor-pointer space-y-1">
                      <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                        {s.nom}
                      </div>
                      {s.nomArabe !== "Non communiqué" && (
                        <div className="text-[11px] text-slate-500" dir="rtl">
                          {s.nomArabe}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {s.gouvernorat} · {s.delegation}
                        </span>
                        {s.directeurFondateur !== "Non communiqué" && <span>· Dir: {s.directeurFondateur}</span>}
                        {s.plateformeEleve === "Oui" && (
                          <span className="text-sky-600 dark:text-sky-400 font-medium">💻 {s.plateformeDetail}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <div className="flex-1 min-w-[140px]">
                        <MondayStatusSelect
                          value={s.stage}
                          options={FUNNEL_STAGES}
                          onChange={(val) => moveStage(s.id, val)}
                          ariaLabel="Étape tunnel"
                        />
                      </div>
                      {hasPhone && (
                        <a
                          href={`tel:${s.telephone.replace(/\s+/g, "")}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" /> Appeler
                        </a>
                      )}
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WA
                        </a>
                      )}
                      <button
                        onClick={() => onBookAppointmentForSchool(s)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-violet-600/10 text-violet-600 font-semibold"
                      >
                        📅 RDV
                      </button>
                      <button
                        onClick={() => onCreateInvoiceForSchool(s)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/10 text-blue-600 font-semibold"
                      >
                        + Devis
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-[#15161E] border-b border-slate-200 dark:border-[#23252F]">
                <tr>
                  <th className="py-3.5 px-3.5 w-9">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && items.every((i) => selectedIds.includes(i.id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])
                      }
                    />
                  </th>
                  <th className="py-3.5 px-3.5">ID / Vague</th>
                  <th className="py-3.5 px-3.5">Établissement (FR / AR)</th>
                  <th className="py-3.5 px-3.5">Gouvernorat</th>
                  <th className="py-3.5 px-3.5">Directeur &amp; Plateforme</th>
                  <th className="py-3.5 px-3.5">Étape Tunnel</th>
                  <th className="py-3.5 px-3.5 text-right">Valeur Estimée</th>
                  <th className="py-3.5 px-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-[#23252F]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm font-semibold text-slate-500">
                      Chargement des prospects...
                    </td>
                  </tr>
                ) : (
                  items.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => openDetail(s.id)}
                      className="hover:bg-[#F5F7FF] dark:hover:bg-white/[0.03] cursor-pointer transition"
                    >
                      <td className="py-3.5 px-3.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            )
                          }
                        />
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#4B5563] dark:text-[#9CA3AF]">{s.id}</div>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            s.vague === "V1"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : s.vague === "V2"
                              ? "bg-blue-500/15 text-blue-700 dark:text-blue-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {s.vague}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 max-w-[300px]">
                        <div className="font-display font-bold text-[15px] text-[#111827] dark:text-white truncate">
                          {s.nom}
                        </div>
                        {s.nomArabe !== "Non communiqué" && (
                          <div className="text-xs font-medium text-[#4B5563] dark:text-[#A1A6B8] truncate mt-0.5" dir="rtl">
                            {s.nomArabe}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <div className="font-bold text-sm text-[#1F2937] dark:text-white">{s.gouvernorat}</div>
                        <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] truncate max-w-[140px]">
                          {s.delegation}
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5 max-w-[240px]">
                        <div className="truncate font-semibold text-sm text-[#1F2937] dark:text-[#E5E7EB]">
                          {s.directeurFondateur !== "Non communiqué" ? s.directeurFondateur : "—"}
                        </div>
                        {s.plateformeEleve === "Oui" && (
                          <div className="text-xs font-semibold text-sky-700 dark:text-sky-400 truncate mt-0.5">
                            💻 {s.plateformeDetail}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5" onClick={(e) => e.stopPropagation()}>
                        <MondayStatusSelect
                          compact
                          value={s.stage}
                          options={FUNNEL_STAGES}
                          onChange={(val) => moveStage(s.id, val)}
                          ariaLabel="Étape tunnel"
                        />
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-mono whitespace-nowrap">
                        <div className="font-extrabold text-[15px] text-[#111827] dark:text-white">
                          {formatTndClient(s.montantEstimeMillimes)}
                        </div>
                        <div className="text-xs font-bold text-[#6161FF] dark:text-[#A5A6FF]">{s.offreCible}</div>
                      </td>
                      <td className="py-3.5 px-3.5 text-right whitespace-nowrap space-x-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onBookAppointmentForSchool(s)}
                          className="px-3 py-1.5 rounded-lg bg-violet-600/12 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white text-xs font-extrabold transition"
                          title="Booker un RDV sur l'Agenda & Carte"
                        >
                          📅 RDV
                        </button>
                        <button
                          onClick={() => onCreateInvoiceForSchool(s)}
                          className="px-3 py-1.5 rounded-lg bg-[#6161FF]/12 hover:bg-[#6161FF] text-[#4B4BE8] dark:text-[#A5A6FF] hover:text-white text-xs font-extrabold transition"
                        >
                          + Devis
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. KANBAN 7 STAGES VIEW */}
      {subView === "kanban" && (
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-4 custom-scroll">
          {FUNNEL_STAGES.map((st) => {
            const colItems = items.filter((i) => i.stage === st.id);
            const colTotal = colItems.reduce((acc, i) => acc + i.montantEstimeMillimes, 0);
            return (
              <div
                key={st.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("schoolId");
                  if (id) moveStage(id, st.id);
                }}
                className="w-[84vw] sm:w-72 shrink-0 snap-center rounded-2xl bg-[#ECEFF8]/75 dark:bg-[#1C203D] border border-[#E6E9EF] dark:border-[#30355B] overflow-hidden flex flex-col max-h-[680px]"
              >
                <div
                  style={{ backgroundColor: st.hex }}
                  className="px-3.5 py-2.5 text-white flex items-center justify-between"
                >
                  <span className="text-xs font-extrabold">{st.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-black/20 text-[11px] font-mono font-bold">
                    {colItems.length}
                  </span>
                </div>
                <div className="px-3 py-1.5 text-[11px] font-mono text-[#676879] dark:text-[#9699A6] border-b border-[#E6E9EF] dark:border-[#30355B] bg-white/60 dark:bg-[#212542]/60">
                  Total : {formatTndClient(colTotal)}
                </div>

                <div className="p-2.5 space-y-2 overflow-y-auto custom-scroll flex-1">
                  {colItems.slice(0, 50).map((s) => (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("schoolId", s.id)}
                      onClick={() => openDetail(s.id)}
                      className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 cursor-grab active:cursor-grabbing space-y-1.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-slate-400">
                          {s.id} · {s.vague}
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatTndClient(s.montantEstimeMillimes)}
                        </span>
                      </div>
                      <div className="text-xs font-bold leading-snug line-clamp-2">{s.nom}</div>
                      <div className="text-[11px] text-slate-500 flex items-center justify-between">
                        <span>{s.gouvernorat}</span>
                        {s.plateformeEleve === "Oui" && <span className="text-sky-500 font-semibold">💻 Équipée</span>}
                      </div>
                      <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                        <MondayStatusSelect
                          compact
                          value={s.stage}
                          options={FUNNEL_STAGES}
                          onChange={(val) => moveStage(s.id, val)}
                          ariaLabel="Déplacer vers étape"
                        />
                      </div>
                    </div>
                  ))}
                  {colItems.length > 50 && (
                    <div className="text-[11px] text-center text-slate-400 py-1">
                      + {colItems.length - 50} autres (utilisez les filtres Vague / Gouvernorat)
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. TUNISIA INTERACTIVE GOOGLE MAPS VIEW */}
      {subView === "map" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] p-4 shadow-card">
          <div className="lg:col-span-8">
            <GoogleMapTunisia
              pins={crmMapPins}
              focusedId={mapFocusId}
              onSelectPin={(pin) => setMapFocusId(pin.id)}
              onClearFocus={() => setMapFocusId(null)}
              onOpenDetail={(id) => openDetail(id)}
              legend={[
                { label: "Vague 1 Prioritaire", color: "#6161FF" },
                { label: "Vague 2 Expansion", color: "#0EA5E9" },
                { label: "Vague 3 Hors CNP", color: "#FDAB3D" },
                { label: "Client Signé ✓", color: "#00C875" },
              ]}
              extraActions={(pin) => {
                const school = items.find((x) => x.id === pin.id);
                if (!school) return null;
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => onBookAppointmentForSchool(school)}
                      className="px-2.5 py-1.5 rounded-xl bg-violet-600/15 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white text-xs font-extrabold transition"
                    >
                      📅 RDV
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateInvoiceForSchool(school)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#6161FF]/15 hover:bg-[#6161FF] text-[#4B4BE8] dark:text-[#A5A6FF] hover:text-white text-xs font-extrabold transition"
                    >
                      + Devis
                    </button>
                  </>
                );
              }}
            />
          </div>

          <div className="lg:col-span-4 flex flex-col max-h-[660px]">
            <div className="text-sm font-display font-extrabold pb-2.5 border-b border-[#E6E9EF] dark:border-[#23252F] flex items-center justify-between text-[#111827] dark:text-white">
              <span>Établissements ({items.length})</span>
              <span className="text-xs font-semibold text-[#676879] dark:text-[#9CA3AF]">
                Cliquer pour localiser
              </span>
            </div>
            <div className="overflow-y-auto custom-scroll divide-y divide-[#E6E9EF] dark:divide-[#23252F] flex-1">
              {items.slice(0, 150).map((s) => {
                const isFocused = mapFocusId === s.id;
                const stageMeta = FUNNEL_STAGES.find((st) => st.id === s.stage);
                return (
                  <div
                    key={s.id}
                    onClick={() => setMapFocusId(s.id)}
                    className={`py-3 px-2.5 cursor-pointer flex items-center justify-between gap-2 transition rounded-xl ${
                      isFocused
                        ? "bg-[#ECEEFF] dark:bg-[#6161FF]/20"
                        : "hover:bg-[#F6F7FB] dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#111827] dark:text-white truncate">{s.nom}</div>
                      <div className="text-xs font-medium text-[#4B5563] dark:text-[#A1A6B8] truncate mt-0.5">
                        {s.gouvernorat} · {s.vague} · {s.cycleSecondaire}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        style={{ backgroundColor: stageMeta?.hex || "#797E93" }}
                        className="text-[10px] font-extrabold text-white px-2 py-0.5 rounded-md"
                      >
                        {stageMeta ? stageMeta.label.split(".")[0] : s.stage}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(s.id);
                        }}
                        className="px-2 py-1 rounded-lg bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#2B2E3B] text-xs font-bold text-[#6161FF] hover:bg-[#6161FF] hover:text-white transition"
                      >
                        Fiche
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER EDITABLE SCHOOL DRAWER */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#111217] h-full overflow-y-auto custom-scroll p-5 sm:p-6 space-y-6 shadow-2xl border-l border-[#E6E9EF] dark:border-[#23252F]"
          >
            {/* Hero Sticky Header */}
            <div className="sticky top-0 z-10 bg-white dark:bg-[#111217] -mx-5 sm:-mx-6 px-5 sm:px-6 pt-1 pb-4 border-b border-[#E6E9EF] dark:border-[#23252F] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-extrabold px-2.5 py-0.5 rounded-md bg-[#ECEFF8] dark:bg-[#1E202B] text-[#111827] dark:text-white">
                      {selected.id}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#6161FF]/15 text-[#4B4BE8] dark:text-[#A5A6FF] font-extrabold">
                      {selected.segmentCible}
                    </span>
                    <span className="font-bold text-[#4B5563] dark:text-[#A1A6B8]">
                      · {selected.gouvernorat}
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-1.5 text-[#111827] dark:text-white leading-tight">
                    {selected.nom}
                  </h2>
                  {selected.nomArabe !== "Non communiqué" && (
                    <div className="text-sm font-medium text-[#4B5563] dark:text-[#A1A6B8] mt-0.5" dir="rtl">
                      {selected.nomArabe}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#1A1C24] hover:bg-[#ECEFF8] dark:hover:bg-white/10 text-[#111827] dark:text-white shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Bold Quick Metric Highlights */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F]">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#676879] dark:text-[#9CA3AF]">
                    Valeur annuelle
                  </div>
                  <div className="font-mono font-extrabold text-sm sm:text-base text-[#008A50] dark:text-[#00E085] mt-0.5">
                    {formatTndClient(selected.montantEstimeMillimes)}
                  </div>
                </div>
                <div className="px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F]">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#676879] dark:text-[#9CA3AF]">
                    Effectif estimé
                  </div>
                  <div className="font-mono font-extrabold text-sm sm:text-base text-[#111827] dark:text-white mt-0.5">
                    {selected.nbElevesNum || 250} élèves
                  </div>
                </div>
                <div className="px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F]">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#676879] dark:text-[#9CA3AF]">
                    Vague &amp; Offre
                  </div>
                  <div className="font-extrabold text-sm sm:text-base text-[#6161FF] dark:text-[#A5A6FF] mt-0.5 truncate">
                    {selected.vague} · {selected.offreCible}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Action Bar */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={saveSelected}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Save className="w-4 h-4" /> {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
              {(() => {
                const wa = buildWhatsAppUrl(selected);
                return wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:opacity-90 text-white text-sm font-extrabold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" /> WhatsApp
                  </a>
                ) : null;
              })()}
              {(() => {
                const ml = buildMailtoUrl(selected);
                return ml ? (
                  <a
                    href={ml}
                    className="px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] hover:bg-[#F6F7FB] dark:hover:bg-white/5 text-sm font-bold text-[#111827] dark:text-white inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" /> Email pitch
                  </a>
                ) : null;
              })()}
              <button
                onClick={() => {
                  const sc = selected;
                  setSelected(null);
                  onBookAppointmentForSchool(sc);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-extrabold inline-flex items-center gap-1.5"
              >
                📅 RDV
              </button>
              <button
                onClick={() => {
                  const sc = selected;
                  setSelected(null);
                  onCreateInvoiceForSchool(sc);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" /> Devis TND
              </button>
            </div>

            {/* Section 1: CRM Funnel & Pricing Fields */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E6E9EF] dark:border-[#23252F] border-l-4 border-l-[#6161FF] space-y-4">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#6161FF]" />
                1. Pilotage Commercial &amp; Qualification
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Étape du tunnel
                  </label>
                  <select
                    value={selected.stage}
                    onChange={(e) => setSelected({ ...selected, stage: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-bold text-[#111827] dark:text-white"
                  >
                    {FUNNEL_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Vague commerciale
                  </label>
                  <select
                    value={selected.vague}
                    onChange={(e) => setSelected({ ...selected, vague: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  >
                    <option value="V1">Vague 1 · Prioritaires</option>
                    <option value="V2">Vague 2 · Expansion 0 DT</option>
                    <option value="V3">Vague 3 · Hors CNP</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Offre ciblée
                  </label>
                  <select
                    value={selected.offreCible}
                    onChange={(e) => setSelected({ ...selected, offreCible: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  >
                    <option value="PILOTE">Formule 1 · Pack Pilote (2 500–4 000 DT)</option>
                    <option value="B2B">Formule 2 · Licence École B2B (40–60 DT/él.)</option>
                    <option value="B2B2C_0DT">Formule 3 · École à 0 DT (B2B2C)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Valeur annuelle estimée (TND)
                  </label>
                  <input
                    type="number"
                    step="100"
                    value={Math.round(selected.montantEstimeMillimes / 1000)}
                    onChange={(e) =>
                      setSelected({ ...selected, montantEstimeMillimes: Number(e.target.value) * 1000 })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-mono font-extrabold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Prochain rappel commercial
                  </label>
                  <input
                    type="date"
                    value={selected.prochainRappel ? new Date(selected.prochainRappel).toISOString().slice(0, 10) : ""}
                    onChange={(e) => setSelected({ ...selected, prochainRappel: e.target.value || null })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Commercial assigné
                  </label>
                  <input
                    placeholder="ex: Hatem / Commercial V1"
                    value={selected.assignedTo || ""}
                    onChange={(e) => setSelected({ ...selected, assignedTo: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-white dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Editable School Info */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#15161D] border border-[#E6E9EF] dark:border-[#23252F] space-y-4">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00C875]" />
                2. Coordonnées &amp; Identité Établissement
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Directeur / Fondateur
                  </label>
                  <input
                    value={selected.directeurFondateur}
                    onChange={(e) => setSelected({ ...selected, directeurFondateur: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Matricule Fiscal Client (Tunisie)
                  </label>
                  <input
                    placeholder="ex: 1234567/A/M/000"
                    value={selected.matriculeFiscalClient}
                    onChange={(e) => setSelected({ ...selected, matriculeFiscalClient: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#111217] text-sm font-mono font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#6161FF]" /> Téléphone
                  </label>
                  <input
                    value={selected.telephone}
                    onChange={(e) => setSelected({ ...selected, telephone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#111217] text-sm font-mono font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#6161FF]" /> Email
                  </label>
                  <input
                    value={selected.email}
                    onChange={(e) => setSelected({ ...selected, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#111217] text-sm font-semibold text-[#111827] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#0086C0]" /> Site web &amp; Plateforme détectée
                  </label>
                  <div className="text-sm p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] space-y-1">
                    <div className="text-[#1F2937] dark:text-[#E5E7EB]">
                      <strong className="font-bold">Site :</strong> {selected.siteWeb}
                    </div>
                    <div className="text-sky-700 dark:text-sky-400 font-semibold">
                      <strong>Plateforme :</strong>{" "}
                      {selected.plateformeEleve === "Oui" ? selected.plateformeDetail : "Aucune plateforme identifiée"}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-extrabold text-[#1F2937] dark:text-[#E5E7EB] block mb-1.5">
                    Notes &amp; Observations
                  </label>
                  <textarea
                    rows={3}
                    value={selected.commentaires}
                    onChange={(e) => setSelected({ ...selected, commentaires: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D0D4E4] dark:border-[#2B2E3B] bg-[#FAFBFE] dark:bg-[#111217] text-sm font-medium text-[#111827] dark:text-white leading-relaxed"
                  />
                </div>
              </div>
            </div>

            {/* Multi-Contacts Section */}
            <div className="space-y-3 pt-4 border-t border-[#E6E9EF] dark:border-[#23252F] text-sm">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6161FF]" /> 3. Contacts &amp; Décideurs ({selected.contacts?.length || 0})
              </h3>
              {selected.contacts && selected.contacts.length > 0 && (
                <div className="space-y-1.5">
                  {selected.contacts.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold">
                          {c.nomComplet} <span className="text-[10px] font-normal text-slate-500">· {c.role}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {c.telephone || "—"} {c.email ? `· ${c.email}` : ""}
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          await fetch(`/api/schools/${selected.id}/contacts?contactId=${c.id}`, { method: "DELETE" });
                          openDetail(selected.id);
                        }}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={addContact} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input required placeholder="Nom contact" value={cNom} onChange={(e) => setCNom(e.target.value)} className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
                <input placeholder="Rôle (ex: Proviseur)" value={cRole} onChange={(e) => setCRole(e.target.value)} className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
                <input placeholder="Téléphone" value={cTel} onChange={(e) => setCTel(e.target.value)} className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
                <input placeholder="Email" value={cMail} onChange={(e) => setCMail(e.target.value)} className="px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
                <button type="submit" className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold">
                  + Contact
                </button>
              </form>
            </div>

            {/* Post-Signature 48h Onboarding Checklist */}
            <div className="space-y-3 pt-4 border-t border-[#E6E9EF] dark:border-[#23252F] text-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <Rocket className="w-4 h-4" /> 4. Onboarding Déploiement 48h
                </h3>
                {(!selected.onboardingSteps || selected.onboardingSteps.length === 0) && (
                  <button
                    onClick={() => startOnboarding(selected.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 font-semibold hover:bg-emerald-600 hover:text-white transition"
                  >
                    + Démarrer Checklist 48h
                  </button>
                )}
              </div>
              {selected.onboardingSteps && selected.onboardingSteps.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500">
                    Avancement :{" "}
                    <strong>
                      {selected.onboardingSteps.filter((x) => x.terminee).length} / {selected.onboardingSteps.length} étapes
                    </strong>
                  </div>
                  {selected.onboardingSteps.map((st) => (
                    <label
                      key={st.id}
                      className={`p-2.5 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                        st.terminee
                          ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={st.terminee}
                        onChange={(e) => toggleOnboardingStep(st.id, e.target.checked)}
                        className="mt-0.5 accent-emerald-600"
                      />
                      <div>
                        <div className={`font-semibold ${st.terminee ? "line-through opacity-70" : ""}`}>
                          {st.ordre}. {st.titre}
                        </div>
                        <div className="text-[11px] text-slate-500">{st.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Booked Appointments for this school */}
            {selected.appointments && selected.appointments.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                  📅 Rendez-vous placés ({selected.appointments.length})
                </h3>
                {selected.appointments.map((ap) => (
                  <div key={ap.id} className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 text-xs flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">{ap.titre}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(ap.dateDebut).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · {ap.dureeMin} min · {ap.lieuOuLien}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 font-bold text-[10px]">
                      {ap.statut}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* School Attachments & Documents */}
            <div className="space-y-3 pt-4 border-t border-[#E6E9EF] dark:border-[#23252F] text-sm">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-[#6161FF]" /> 5. Pièces jointes &amp; Contrats ({selected.documents?.length || 0})
              </h3>
              {selected.documents && selected.documents.length > 0 && (
                <div className="space-y-1.5">
                  {selected.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {doc.titre}{" "}
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600">
                            {doc.categorie}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {doc.fileName} · {Math.round(doc.sizeBytes / 1024)} Ko
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={doc.dataUrl}
                          download={doc.fileName}
                          className="px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold"
                        >
                          Télécharger
                        </a>
                        <button
                          onClick={async () => {
                            await fetch(`/api/schools/${selected.id}/documents?docId=${doc.id}`, { method: "DELETE" });
                            openDetail(selected.id);
                          }}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  placeholder="Titre (ex: Convention signée 2026)"
                  value={docTitre}
                  onChange={(e) => setDocTitre(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
                <select
                  value={docCat}
                  onChange={(e) =>
                    setDocCat(e.target.value as "CONVENTION" | "BON_COMMANDE" | "ATTESTATION_TVA" | "RIB" | "AUTRE")
                  }
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value="CONVENTION">Convention signée</option>
                  <option value="BON_COMMANDE">Bon de Commande</option>
                  <option value="ATTESTATION_TVA">Attestation TVA</option>
                  <option value="RIB">RIB / Coordonnées</option>
                  <option value="AUTRE">Autre pièce</option>
                </select>
                <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-center cursor-pointer inline-flex items-center justify-center gap-1">
                  <Upload className="w-3.5 h-3.5" /> Joindre fichier (≤2 Mo)
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadSchoolDoc(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Log Activity & Reminders */}
            <div className="space-y-3 pt-4 border-t border-[#E6E9EF] dark:border-[#23252F] text-sm">
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#111827] dark:text-white">
                6. Journal d&apos;Activités &amp; Relances ({selected.activities.length})
              </h3>
              <form onSubmit={addActivity} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={actType}
                    onChange={(e) => setActType(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="APPEL">📞 Appel</option>
                    <option value="EMAIL">✉️ Email</option>
                    <option value="WHATSAPP">💬 WhatsApp</option>
                    <option value="DEMO">💻 Démo</option>
                    <option value="VISITE">🏫 Visite</option>
                    <option value="NOTE">📝 Note</option>
                  </select>
                  <input
                    required
                    placeholder="Résumé (ex: Appel directeur, intéressé pilote)"
                    value={actTitre}
                    onChange={(e) => setActTitre(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={actRappel}
                    onChange={(e) => setActRappel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    title="Date de relance"
                  />
                  <input
                    placeholder="Détails optionnels..."
                    value={actContenu}
                    onChange={(e) => setActContenu(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {selected.activities.map((a) => (
                  <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">
                        [{a.type}] {a.titre}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(a.createdAt).toLocaleDateString("fr-FR")}
                      </span>
                    </div>
                    {a.contenu && <p className="text-slate-500 mt-1">{a.contenu}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. COMMERCIAL FOLLOW-UP INBOX VIEW */}
      {subView === "inbox" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-rose-600">
              <Clock className="w-4 h-4" /> Rappels Écoles Échus / Aujourd&apos;hui ({inboxData.dueSchools.length})
            </h3>
            {inboxData.dueSchools.length === 0 ? (
              <p className="text-slate-500">Aucun rappel école en retard. Définissez un « Prochain rappel » sur une fiche école pour qu&apos;elle apparaisse ici.</p>
            ) : (
              inboxData.dueSchools.map((s) => (
                <div
                  key={s.id}
                  onClick={() => openDetail(s.id)}
                  className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 cursor-pointer hover:border-rose-500 space-y-1"
                >
                  <div className="font-bold flex justify-between gap-2">
                    <span className="truncate">{s.nom}</span>
                    <span className="font-mono text-[10px] text-rose-600">
                      {new Date(s.prochainRappel).toLocaleDateString("fr-TN")}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {s.gouvernorat} · {s.stage} · {formatTndClient(s.montantEstimeMillimes)}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-blue-600">
              <Inbox className="w-4 h-4" /> Tâches &amp; Relances d&apos;Activités ({inboxData.pendingActivities.length})
            </h3>
            {inboxData.pendingActivities.length === 0 ? (
              <p className="text-slate-500">Aucune tâche commerciale en attente.</p>
            ) : (
              inboxData.pendingActivities.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={() => openDetail(a.school.id)} className="font-bold text-left hover:text-blue-600">
                      [{a.type}] {a.titre}
                    </button>
                    <button
                      onClick={async () => {
                        await fetch("/api/schools/inbox", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ activityId: a.id, terminee: true }),
                        });
                        fetchInbox();
                        showToast("Relance marquée terminée !");
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold shrink-0"
                    >
                      Fait
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {a.school.nom} · {new Date(a.dateRappel).toLocaleDateString("fr-TN")}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-amber-600">
              <Clock className="w-4 h-4" /> Deals Inactifs &gt; 5 jours ({inboxData.staleDeals.length})
            </h3>
            {inboxData.staleDeals.length === 0 ? (
              <p className="text-slate-500">Aucun deal stagnant dans le tunnel.</p>
            ) : (
              inboxData.staleDeals.map((s) => (
                <div
                  key={s.id}
                  onClick={() => openDetail(s.id)}
                  className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 cursor-pointer hover:border-amber-500 space-y-1"
                >
                  <div className="font-bold truncate">{s.nom}</div>
                  <div className="text-[11px] text-slate-500">
                    {s.stage} · {s.gouvernorat} · MAJ {new Date(s.updatedAt).toLocaleDateString("fr-TN")}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {showCsvImport && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold">Importer / Enrichir Écoles via CSV</h2>
              <button onClick={() => setShowCsvImport(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-500">
              Colonnes reconnues (séparateur <code>;</code> ou <code>,</code>) :{" "}
              <code>id, nom, gouvernorat, delegation, directeur, telephone, email, mf, vague</code>. Les écoles existantes (par ID ou nom) sont enrichies sans doublon.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) parseCsvFile(f);
              }}
              className="w-full px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700"
            />
            {csvRows.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950 font-bold">
                  Aperçu : {csvRows.length} ligne(s) prête(s) à importer
                </div>
                {csvRows.slice(0, 8).map((r, i) => (
                  <div key={i} className="px-3 py-1.5 flex justify-between gap-2">
                    <span className="font-semibold truncate">{r.id ? `${r.id} · ` : ""}{r.nom}</span>
                    <span className="text-slate-500 font-mono truncate">{r.telephone || r.email || r.gouvernorat}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCsvImport(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button
                disabled={csvRows.length === 0 || importingCsv}
                onClick={runCsvImport}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-40"
              >
                {importingCsv ? "Importation..." : `Importer ${csvRows.length} ligne(s)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW SCHOOL MODAL */}
      {showNewSchool && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={createNewSchool}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold">Ajouter un Nouvel Établissement</h2>
              <button type="button" onClick={() => setShowNewSchool(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input required placeholder="Nom de l'école / collège / lycée *" value={nsNom} onChange={(e) => setNsNom(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={nsGov} onChange={(e) => setNsGov(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <select value={nsVague} onChange={(e) => setNsVague(e.target.value as "V1" | "V2" | "V3")} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="V1">Vague 1 · Prioritaire</option>
                <option value="V2">Vague 2 · Expansion</option>
                <option value="V3">Vague 3 · Hors CNP</option>
              </select>
            </div>
            <input placeholder="Ville / Délégation" value={nsDel} onChange={(e) => setNsDel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <input placeholder="Nom du Directeur / Fondateur" value={nsDir} onChange={(e) => setNsDir(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input placeholder="Téléphone (+216 ...)" value={nsTel} onChange={(e) => setNsTel(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              <input placeholder="Email" value={nsMail} onChange={(e) => setNsMail(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewSchool(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Créer la fiche</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
