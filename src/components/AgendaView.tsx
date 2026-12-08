"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  MapPin,
  Plus,
  Clock,
  Phone,
  Mail,
  Globe,
  CheckCircle2,
  Download,
  Trash2,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Save,
  FileText,
  Sparkles,
  User,
  Mic,
  MicOff,
  Link2,
  List,
} from "lucide-react";
import { formatTndClient } from "@/lib/constants";
import type { SchoolItem } from "./CrmView";
import GoogleMapTunisia, { type GoogleMapPin } from "./GoogleMapTunisia";

interface AppointmentRecord {
  id: string;
  schoolId: string;
  titre: string;
  type: "DEMO_VISIO" | "VISITE_ECOLE" | "APPEL_QUALIF" | "SIGNATURE";
  statut: "PLANIFIE" | "CONFIRME" | "REALISE" | "REPORTE" | "ANNULE";
  dateDebut: string;
  dureeMin: number;
  lieuOuLien: string;
  contactNom: string;
  notes: string;
  school: {
    id: string;
    nom: string;
    nomArabe: string;
    segmentCible: string;
    tagProgramme: string;
    cycleSecondaire: string;
    plateformeEleve: string;
    plateformeDetail: string;
    gouvernorat: string;
    delegation: string;
    adresse: string;
    latitude: number;
    longitude: number;
    vague: string;
    stage: string;
    offreCible: string;
    montantEstimeMillimes: number;
    nbElevesNum: number;
    telephone: string;
    email: string;
    siteWeb: string;
    directeurFondateur: string;
    commentaires: string;
  };
}

const START_HOUR = 8;
const END_HOUR = 19;
const HOUR_HEIGHT = 58; // px per hour on Week grid
const DAYS_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const TYPE_META: Record<
  string,
  { label: string; short: string; hex: string; blockCls: string }
> = {
  VISITE_ECOLE: {
    label: "🏫 Visite sur place",
    short: "Visite",
    hex: "#2563eb",
    blockCls:
      "bg-blue-600/15 dark:bg-blue-500/20 border-l-4 border-blue-600 text-blue-950 dark:text-blue-100 hover:bg-blue-600/25",
  },
  DEMO_VISIO: {
    label: "💻 Démo Visio",
    short: "Visio",
    hex: "#7c3aed",
    blockCls:
      "bg-violet-600/15 dark:bg-violet-500/20 border-l-4 border-violet-600 text-violet-950 dark:text-violet-100 hover:bg-violet-600/25",
  },
  APPEL_QUALIF: {
    label: "📞 Appel Direction",
    short: "Appel",
    hex: "#0284c7",
    blockCls:
      "bg-sky-600/15 dark:bg-sky-500/20 border-l-4 border-sky-500 text-sky-950 dark:text-sky-100 hover:bg-sky-600/25",
  },
  SIGNATURE: {
    label: "✍️ Signature Contrat",
    short: "Signature",
    hex: "#059669",
    blockCls:
      "bg-emerald-600/15 dark:bg-emerald-500/20 border-l-4 border-emerald-600 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-600/25",
  },
};

function startOfWeekMonday(d: Date): Date {
  const res = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = res.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  res.setDate(res.getDate() + diff);
  return res;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function fmtHM(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function fmtLocalDatetimeInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${h}:${min}`;
}

function googleCalendarUrl(appt: AppointmentRecord): string {
  const start = new Date(appt.dateDebut);
  const end = new Date(start.getTime() + appt.dureeMin * 60_000);
  const toGcal = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const title = `EDUGO — ${appt.school.nom} (${appt.titre})`;
  const details = [
    `Établissement : ${appt.school.nom} (${appt.school.id})`,
    `Interlocuteur : ${appt.contactNom || appt.school.directeurFondateur}`,
    `Téléphone : ${appt.school.telephone}`,
    `Plateforme actuelle : ${
      appt.school.plateformeEleve === "Oui" ? appt.school.plateformeDetail : "Aucune"
    }`,
    `Offre ciblée : ${appt.school.offreCible} (${formatTndClient(
      appt.school.montantEstimeMillimes
    )})`,
    appt.notes ? `\nNotes de préparation :\n${appt.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const loc = appt.lieuOuLien || `${appt.school.adresse}, ${appt.school.gouvernorat}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${toGcal(start)}/${toGcal(end)}`,
    details,
    location: loc,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function getBattlecardAngle(platDetail: string, vague: string): string {
  const p = (platDetail || "").toLowerCase();
  if (p.includes("noor") || p.includes("mcourser")) {
    return "Concurrent direct captif (Les Écoles Idéales) : jouez la neutralité totale et la marque blanche indépendante.";
  }
  if (p.includes("pronote")) {
    return "PRONOTE gère la vie scolaire mais 0 contenu CNP : vendez EDUGO en plug-in 48h (cours + exos auto-corrigés).";
  }
  if (p.includes("educanet") || p.includes("amed") || p.includes("vnext") || p.includes("vyzyo")) {
    return "ERP administratif déjà en place : gardez leur ERP intact et ajoutez la couche pédagogique interactive 9ème & Bac.";
  }
  if (vague === "V2") {
    return "Cible Expansion : proposez directement le modèle viral « École à 0 DT » (89–119 DT/parent + 15–20% rétrocession).";
  }
  return "Double douleur parents (800–2 500 DT sur TakiAcademy) : équipez l'école avec un suivi interactif 8× moins cher.";
}

export default function AgendaView({
  prefillSchool,
  onClearPrefill,
  onOpenSchool,
  onCreateInvoice,
}: {
  prefillSchool?: SchoolItem | null;
  onClearPrefill: () => void;
  onOpenSchool: (schoolId: string) => void;
  onCreateInvoice?: (school: SchoolItem) => void;
}) {
  const [items, setItems] = useState<AppointmentRecord[]>([]);
  const [viewMode, setViewMode] = useState<"day" | "week" | "month" | "map">("week");
  const [mapFocusId, setMapFocusId] = useState<string | null>(null);
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selected, setSelected] = useState<AppointmentRecord | null>(null);
  const [savingDetail, setSavingDetail] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("day");
    }
  }, []);

  // Booking Modal State
  const [showModal, setShowModal] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolOptions, setSchoolOptions] = useState<SchoolItem[]>([]);
  const [pickedSchool, setPickedSchool] = useState<{
    id: string;
    nom: string;
    gouvernorat: string;
    adresse: string;
    directeur: string;
  } | null>(null);
  const [titre, setTitre] = useState("Démo live EDUGO (LMS Interactif CNP)");
  const [type, setType] = useState<"DEMO_VISIO" | "VISITE_ECOLE" | "APPEL_QUALIF" | "SIGNATURE">("VISITE_ECOLE");
  const [dateDebut, setDateDebut] = useState(() => {
    const d = new Date(Date.now() + 86400 * 1000);
    d.setHours(10, 0, 0, 0);
    return fmtLocalDatetimeInput(d);
  });
  const [dureeMin, setDureeMin] = useState(45);
  const [lieuOuLien, setLieuOuLien] = useState("");
  const [contactNom, setContactNom] = useState("");
  const [notes, setNotes] = useState("");
  const [autoOpenGcal, setAutoOpenGcal] = useState(false);
  const [toast, setToast] = useState("");
  const [gcalStatus, setGcalStatus] = useState<{ configured: boolean; connected: boolean; email: string; authUrl: string; redirectUri: string } | null>(null);
  const [showGcalSetup, setShowGcalSetup] = useState(false);
  const [listening, setListening] = useState(false);

  const loadGcalStatus = useCallback(async () => {
    const res = await fetch("/api/integrations/google");
    if (res.ok) setGcalStatus(await res.json());
  }, []);

  useEffect(() => {
    loadGcalStatus();
  }, [loadGcalStatus]);

  function toggleVoiceDictation() {
    if (!selected) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      notify("Dictée vocale non supportée par ce navigateur (utilisez Safari ou Chrome).");
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = "fr-FR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (evt: any) => {
      const txt = evt.results?.[0]?.[0]?.transcript || "";
      if (txt) {
        setSelected((prev) =>
          prev
            ? { ...prev, notes: (prev.notes ? prev.notes + "\n" : "") + `• ${txt}` }
            : null
        );
        notify("Dictée ajoutée au compte-rendu !");
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  const loadAppts = useCallback(async () => {
    const res = await fetch("/api/appointments?scope=all");
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    loadAppts();
  }, [loadAppts]);

  useEffect(() => {
    if (prefillSchool) {
      setPickedSchool({
        id: prefillSchool.id,
        nom: prefillSchool.nom,
        gouvernorat: prefillSchool.gouvernorat,
        adresse:
          prefillSchool.adresse !== "Non communiqué"
            ? prefillSchool.adresse
            : prefillSchool.gouvernorat,
        directeur:
          prefillSchool.directeurFondateur !== "Non communiqué"
            ? prefillSchool.directeurFondateur
            : "",
      });
      setLieuOuLien(
        prefillSchool.adresse !== "Non communiqué"
          ? prefillSchool.adresse
          : prefillSchool.gouvernorat
      );
      setContactNom(
        prefillSchool.directeurFondateur !== "Non communiqué"
          ? prefillSchool.directeurFondateur
          : ""
      );
      setShowModal(true);
      onClearPrefill();
    }
  }, [prefillSchool, onClearPrefill]);

  useEffect(() => {
    if (!showModal || !schoolSearch.trim()) {
      setSchoolOptions([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/schools?q=${encodeURIComponent(schoolSearch)}&limit=8`);
      if (res.ok) {
        const d = await res.json();
        setSchoolOptions(d.items || []);
      }
    }, 140);
    return () => clearTimeout(t);
  }, [showModal, schoolSearch]);

  // Week days (Mon..Sun)
  const weekStart = useMemo(() => startOfWeekMonday(cursorDate), [cursorDate]);
  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        return d;
      }),
    [weekStart]
  );

  // Month grid (42 cells starting Monday)
  const monthCells = useMemo(() => {
    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const start = startOfWeekMonday(first);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const activeItems = useMemo(() => items.filter((i) => i.statut !== "ANNULE"), [items]);

  function shiftPeriod(dir: -1 | 1) {
    const next = new Date(cursorDate);
    if (viewMode === "day") next.setDate(next.getDate() + dir);
    else if (viewMode === "week") next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setCursorDate(next);
  }

  function openBookAtSlot(day: Date, hour = 10) {
    const slot = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0);
    setDateDebut(fmtLocalDatetimeInput(slot));
    setShowModal(true);
  }

  async function bookAppt(e: React.FormEvent) {
    e.preventDefault();
    if (!pickedSchool) return;
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schoolId: pickedSchool.id,
        titre,
        type,
        dateDebut: new Date(dateDebut).toISOString(),
        dureeMin: Number(dureeMin),
        lieuOuLien,
        contactNom,
        notes,
      }),
    });
    if (res.ok) {
      const created: AppointmentRecord = await res.json();
      setShowModal(false);
      setNotes("");
      await loadAppts();
      setSelected(created);
      notify("RDV booké ! École avancée en « Démo planifiée » sur le Kanban.");
      if (autoOpenGcal) {
        window.open(googleCalendarUrl(created), "_blank", "noopener,noreferrer");
      }
    }
  }

  async function saveSelectedDetail() {
    if (!selected) return;
    setSavingDetail(true);
    const res = await fetch(`/api/appointments/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre: selected.titre,
        type: selected.type,
        statut: selected.statut,
        dateDebut: new Date(selected.dateDebut).toISOString(),
        dureeMin: Number(selected.dureeMin),
        lieuOuLien: selected.lieuOuLien,
        contactNom: selected.contactNom,
        notes: selected.notes,
      }),
    });
    setSavingDetail(false);
    if (res.ok) {
      const updated = await res.json();
      setSelected(updated);
      loadAppts();
      notify("Fiche rendez-vous et notes sauvegardées !");
    }
  }

  async function deleteSelected() {
    if (!selected) return;
    await fetch(`/api/appointments/${selected.id}`, { method: "DELETE" });
    setSelected(null);
    loadAppts();
    notify("Rendez-vous supprimé.");
  }

  const today = new Date();
  const headerPeriodLabel =
    viewMode === "day"
      ? cursorDate.toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : viewMode === "week"
      ? `Semaine du ${weekDays[0].toLocaleDateString("fr-FR", {
          day: "2-digit",
          month: "short",
        })} au ${weekDays[6].toLocaleDateString("fr-FR", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}`
      : cursorDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  // Preview end time in modal
  const modalEndStr = useMemo(() => {
    const dt = new Date(dateDebut);
    if (Number.isNaN(dt.getTime())) return "—";
    return fmtHM(new Date(dt.getTime() + dureeMin * 60_000));
  }, [dateDebut, dureeMin]);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Top Google-Calendar-style Toolbar */}
      <div className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCursorDate(new Date())}
            className="min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            Aujourd&apos;hui
          </button>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              onClick={() => shiftPeriod(-1)}
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              title="Précédent"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => shiftPeriod(1)}
              className="min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 border-l border-slate-200 dark:border-slate-700 flex items-center justify-center"
              title="Suivant"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <h2 className="text-sm font-bold capitalize px-1">{headerPeriodLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full sm:w-auto overflow-x-auto no-scrollbar sm:inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-950 text-xs">
            {[
              { id: "day", label: "Jour / Liste", Icon: List },
              { id: "week", label: "Semaine", Icon: Clock },
              { id: "month", label: "Mois", Icon: Calendar },
              { id: "map", label: `Carte (${activeItems.length})`, Icon: MapPin },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setViewMode(id as "day" | "week" | "month" | "map")}
                className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                  viewMode === id
                    ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowGcalSetup((v) => !v)}
            className={`min-h-[38px] sm:min-h-0 px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              gcalStatus?.connected
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            {gcalStatus?.connected ? `Google Cal (${gcalStatus.email})` : "Sync Google"}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="min-h-[38px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Nouveau RDV
          </button>
        </div>
      </div>

      {showGcalSetup && gcalStatus && (
        <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs flex flex-wrap items-center justify-between gap-3">
          {gcalStatus.connected ? (
            <>
              <div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  ✅ Google Calendar OAuth actif ({gcalStatus.email})
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Chaque nouveau RDV créé dans le CRM est automatiquement poussé dans votre Google Agenda (fuseau Africa/Tunis).
                </div>
              </div>
              <button
                onClick={async () => {
                  await fetch("/api/integrations/google", { method: "DELETE" });
                  loadGcalStatus();
                  notify("Google Calendar OAuth déconnecté.");
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
              >
                Déconnecter
              </button>
            </>
          ) : gcalStatus.configured ? (
            <>
              <div>
                <div className="font-bold">Google OAuth prêt — connectez votre compte Google</div>
                <div className="text-slate-600 dark:text-slate-300">
                  Autorisez l&apos;accès pour synchroniser automatiquement chaque RDV créé.
                </div>
              </div>
              <a
                href={gcalStatus.authUrl}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Connecter Google Calendar →
              </a>
            </>
          ) : (
            <div className="space-y-1">
              <div className="font-bold text-blue-900 dark:text-blue-200">
                Synchronisation silencieuse Google Calendar (OAuth 2.0 prêt dans le code)
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                Ajoutez <code className="px-1 rounded bg-white dark:bg-slate-900 font-mono">GOOGLE_CLIENT_ID</code> et{" "}
                <code className="px-1 rounded bg-white dark:bg-slate-900 font-mono">GOOGLE_CLIENT_SECRET</code> dans{" "}
                <code className="font-mono">.env</code> (ou Variables Vercel) avec l&apos;URI de redirection :{" "}
                <code className="px-1 rounded bg-white dark:bg-slate-900 font-mono select-all">{gcalStatus.redirectUri}</code>.
                En attendant, le bouton <strong>Google Calendar</strong> 1-clic et <strong>.ics</strong> fonctionnent déjà sur chaque RDV !
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 0. MOBILE-FIRST DAY & CHRONOLOGICAL AGENDA VIEW ==================== */}
      {viewMode === "day" && (() => {
        const dayEvents = activeItems
          .filter((a) => sameDay(new Date(a.dateDebut), cursorDate))
          .sort((a, b) => new Date(a.dateDebut).getTime() - new Date(b.dateDebut).getTime());
        const upcomingEvents = activeItems
          .filter((a) => new Date(a.dateDebut).getTime() >= new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime())
          .sort((a, b) => new Date(a.dateDebut).getTime() - new Date(b.dateDebut).getTime())
          .slice(0, 12);

        return (
          <div className="space-y-4">
            {/* Week-Day Selector Strip */}
            <div className="grid grid-cols-7 gap-1 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {weekDays.map((day, idx) => {
                const isSelectedDay = sameDay(day, cursorDate);
                const isTodayCell = sameDay(day, today);
                const count = activeItems.filter((a) => sameDay(new Date(a.dateDebut), day)).length;
                return (
                  <button
                    key={idx}
                    onClick={() => setCursorDate(day)}
                    className={`py-2 px-1 rounded-xl flex flex-col items-center gap-0.5 transition ${
                      isSelectedDay
                        ? "bg-blue-600 text-white shadow-sm"
                        : isTodayCell
                        ? "bg-blue-500/10 text-blue-700 dark:text-blue-400"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="text-[10px] font-semibold uppercase opacity-80">{DAYS_SHORT[idx]}</span>
                    <span className="text-sm font-bold">{day.getDate()}</span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        count > 0 ? (isSelectedDay ? "bg-white" : "bg-blue-600") : "bg-transparent"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Selected Day RDVs */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm capitalize">
                    {cursorDate.toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "long" })}
                  </h3>
                  <p className="text-[11px] text-slate-500">{dayEvents.length} rendez-vous prévu(s)</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => openBookAtSlot(cursorDate, 10)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Booker 10h
                  </button>
                  <button
                    onClick={() => openBookAtSlot(cursorDate, 14)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    + 14h
                  </button>
                </div>
              </div>

              {dayEvents.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-950 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  Aucun rendez-vous sur cette journée. Cliquez sur « Booker 10h » pour planifier une visite ou démo.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dayEvents.map((ev) => {
                    const start = new Date(ev.dateDebut);
                    const end = new Date(start.getTime() + ev.dureeMin * 60_000);
                    const meta = TYPE_META[ev.type] || TYPE_META.VISITE_ECOLE;
                    const hasPhone = ev.school.telephone && ev.school.telephone !== "Non communiqué";
                    return (
                      <div
                        key={ev.id}
                        onClick={() => setSelected(ev)}
                        className={`p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer space-y-2 ${meta.blockCls}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-mono font-bold">
                          <span>
                            {fmtHM(start)} → {fmtHM(end)} ({ev.dureeMin} min)
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900 text-[10px]">
                            {ev.statut}
                          </span>
                        </div>
                        <div className="font-bold text-sm">{ev.school.nom}</div>
                        <div className="text-xs opacity-85">
                          {ev.titre} · {ev.contactNom || ev.school.directeurFondateur} ({ev.school.gouvernorat})
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setSelected(ev)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                          >
                            Briefing
                          </button>
                          {hasPhone && (
                            <a
                              href={`tel:${ev.school.telephone.replace(/\s+/g, "")}`}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3" /> Appeler
                            </a>
                          )}
                          <a
                            href={googleCalendarUrl(ev)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" /> GCal
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Upcoming Chronological Queue */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <h3 className="font-bold text-sm">Prochains rendez-vous (Chronologique)</h3>
              {upcomingEvents.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun rendez-vous à venir.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {upcomingEvents.map((ev) => {
                    const start = new Date(ev.dateDebut);
                    return (
                      <button
                        key={ev.id}
                        onClick={() => setSelected(ev)}
                        className="w-full text-left py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1 transition"
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{ev.school.nom}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {start.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" })} ·{" "}
                            {fmtHM(start)} · {ev.school.gouvernorat}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-[10px] shrink-0">
                          {TYPE_META[ev.type]?.short || ev.type}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================== 1. WEEKLY TIME-SLOT GRID (GOOGLE CALENDAR STYLE) ==================== */}
      {viewMode === "week" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <div className="min-w-[820px]">
              {/* Day Headers */}
              <div className="grid grid-cols-[64px_repeat(7,minmax(108px,1fr))] border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="p-2 text-[10px] font-mono text-slate-400 flex items-end justify-center">
                  GMT+1
                </div>
                {weekDays.map((day, idx) => {
                  const isToday = sameDay(day, today);
                  const dayCount = activeItems.filter((a) => sameDay(new Date(a.dateDebut), day)).length;
                  return (
                    <div
                      key={idx}
                      className="p-2.5 text-center border-l border-slate-200 dark:border-slate-800"
                    >
                      <div className="text-[11px] font-semibold uppercase text-slate-500">
                        {DAYS_SHORT[idx]}
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1.5">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold ${
                            isToday
                              ? "bg-blue-600 text-white"
                              : "text-slate-800 dark:text-slate-100"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {dayCount > 0 && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold">
                            {dayCount}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hourly Time Grid */}
              <div className="max-h-[650px] overflow-y-auto custom-scroll">
                <div
                  className="grid grid-cols-[64px_repeat(7,minmax(108px,1fr))] relative"
                  style={{ height: `${(END_HOUR - START_HOUR + 1) * HOUR_HEIGHT}px` }}
                >
              {/* Hour Labels Column */}
              <div className="relative bg-slate-50/50 dark:bg-slate-950/40">
                {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i).map(
                  (h) => (
                    <div
                      key={h}
                      className="absolute w-full text-right pr-2.5 text-[11px] font-mono text-slate-400 -mt-2"
                      style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }}
                    >
                      {String(h).padStart(2, "0")}:00
                    </div>
                  )
                )}
              </div>

              {/* 7 Day Columns */}
              {weekDays.map((day, dIdx) => {
                const dayEvents = activeItems.filter((a) => sameDay(new Date(a.dateDebut), day));
                return (
                  <div
                    key={dIdx}
                    className="relative border-l border-slate-200 dark:border-slate-800"
                  >
                    {/* Clickable empty hourly slots */}
                    {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i).map(
                      (h) => (
                        <div
                          key={h}
                          onClick={() => openBookAtSlot(day, h)}
                          title={`Cliquer pour booker un RDV le ${day.toLocaleDateString("fr-FR")} à ${h}h00`}
                          className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-blue-500/5 cursor-pointer transition"
                          style={{ height: `${HOUR_HEIGHT}px` }}
                        />
                      )
                    )}

                    {/* Placed Appointment Blocks (exact start -> end height!) */}
                    {dayEvents.map((ev) => {
                      const start = new Date(ev.dateDebut);
                      const end = new Date(start.getTime() + ev.dureeMin * 60_000);
                      const startMinutesFromTop =
                        (start.getHours() - START_HOUR) * 60 + start.getMinutes();
                      const topPx = Math.max(0, (startMinutesFromTop / 60) * HOUR_HEIGHT);
                      const heightPx = Math.max(36, (ev.dureeMin / 60) * HOUR_HEIGHT - 2);
                      const meta = TYPE_META[ev.type] || TYPE_META.VISITE_ECOLE;
                      return (
                        <button
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(ev);
                          }}
                          style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                          className={`absolute left-1 right-1 z-10 rounded-lg px-2 py-1 text-left overflow-hidden shadow-sm transition ${meta.blockCls}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold">
                            <span>
                              {fmtHM(start)}–{fmtHM(end)}
                            </span>
                            <span className="opacity-75">{ev.dureeMin}m</span>
                          </div>
                          <div className="text-[11px] font-bold leading-tight truncate mt-0.5">
                            {ev.school.nom}
                          </div>
                          {heightPx >= 48 && (
                            <div className="text-[10px] opacity-80 truncate">
                              {ev.contactNom || ev.school.gouvernorat} · {meta.short}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          </div>
          </div>
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
            <span>💡 Astuce : cliquez sur n&apos;importe quel créneau libre pour booker un RDV, ou cliquez sur un bloc pour ouvrir la fiche briefing complète.</span>
            <span>Visites · Démos Visio · Appels · Signatures</span>
          </div>
        </div>
      )}

      {/* ==================== 2. MONTHLY CALENDAR GRID ==================== */}
      {viewMode === "month" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <div className="min-w-[560px]">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            {DAYS_SHORT.map((d) => (
              <div key={d} className="py-2 text-center text-[11px] font-bold uppercase text-slate-500">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {monthCells.map((day, idx) => {
              const inMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = sameDay(day, today);
              const dayEvents = activeItems.filter((a) => sameDay(new Date(a.dateDebut), day));
              return (
                <div
                  key={idx}
                  onClick={() => openBookAtSlot(day, 10)}
                  className={`min-h-[110px] p-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition ${
                    !inMonth ? "bg-slate-50/60 dark:bg-slate-950/60 opacity-50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                        isToday ? "bg-blue-600 text-white" : ""
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-mono text-slate-400">{dayEvents.length} RDV</span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const s = new Date(ev.dateDebut);
                      const e = new Date(s.getTime() + ev.dureeMin * 60_000);
                      const meta = TYPE_META[ev.type] || TYPE_META.VISITE_ECOLE;
                      return (
                        <button
                          key={ev.id}
                          onClick={(evt) => {
                            evt.stopPropagation();
                            setSelected(ev);
                          }}
                          className={`w-full text-left px-1.5 py-1 rounded text-[10px] truncate block ${meta.blockCls}`}
                        >
                          <span className="font-mono font-bold">
                            {fmtHM(s)}–{fmtHM(e)}
                          </span>{" "}
                          {ev.school.nom}
                        </button>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-blue-600 font-semibold pl-1">
                        +{dayEvents.length - 3} autres
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {/* ==================== 3. GEOLOCATED GOOGLE MAPS OF PLACED APPOINTMENTS ==================== */}
      {viewMode === "map" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 p-4 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-3">
            <div className="w-full flex items-center justify-between pb-2.5 border-b border-[#E6E9EF] dark:border-[#23252F]">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-[#111827] dark:text-white">
                Carte Google Maps des RDV (Itinéraire Chronologique)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#6161FF]/15 text-xs font-mono text-[#6161FF] font-extrabold">
                {activeItems.length} RDV
              </span>
            </div>
            <GoogleMapTunisia
              numberedRoute
              heightClass="h-[420px] sm:h-[500px]"
              pins={activeItems.map((appt, idx): GoogleMapPin => {
                const s = new Date(appt.dateDebut);
                return {
                  id: appt.id,
                  lat: appt.school.latitude,
                  lng: appt.school.longitude,
                  orderNumber: idx + 1,
                  title: appt.school.nom,
                  subtitle: `${s.toLocaleDateString("fr-FR", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                  })} · ${fmtHM(s)} (${appt.dureeMin} min) · ${appt.school.gouvernorat}`,
                  badge: `#${idx + 1} · ${TYPE_META[appt.type]?.label || appt.type}`,
                  color: appt.statut === "REALISE" ? "#00C875" : TYPE_META[appt.type]?.hex || "#6161FF",
                  addressQuery: `${appt.school.nom}, ${appt.school.gouvernorat}, Tunisie`,
                };
              })}
              focusedId={mapFocusId}
              onSelectPin={(pin) => setMapFocusId(pin.id)}
              onClearFocus={() => setMapFocusId(null)}
              onOpenDetail={(id) => {
                const found = activeItems.find((a) => a.id === id);
                if (found) setSelected(found);
              }}
            />
          </div>

          <div className="xl:col-span-5 p-4 rounded-2xl bg-white dark:bg-[#111217] border border-[#E6E9EF] dark:border-[#23252F] shadow-card space-y-2.5 max-h-[620px] overflow-y-auto custom-scroll">
            <h3 className="font-display font-extrabold text-sm sm:text-base pb-2.5 border-b border-[#E6E9EF] dark:border-[#23252F] text-[#111827] dark:text-white">
              Liste de vos RDV placés ({activeItems.length})
            </h3>
            {activeItems.map((appt, idx) => {
              const s = new Date(appt.dateDebut);
              const e = new Date(s.getTime() + appt.dureeMin * 60_000);
              const isFocused = mapFocusId === appt.id;
              return (
                <div
                  key={appt.id}
                  onClick={() => setMapFocusId(appt.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer flex items-start justify-between gap-3 transition ${
                    isFocused
                      ? "border-[#6161FF] bg-[#ECEEFF]/60 dark:bg-[#6161FF]/15"
                      : "border-[#E6E9EF] dark:border-[#23252F] hover:border-[#6161FF]"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-[#6161FF] text-white font-extrabold text-xs inline-flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#111827] dark:text-white truncate">{appt.school.nom}</div>
                      <div className="text-xs text-[#4B5563] dark:text-[#A1A6B8] mt-0.5 font-mono">
                        {s.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" })} ·{" "}
                        <strong className="text-[#111827] dark:text-white">
                          {fmtHM(s)} → {fmtHM(e)}
                        </strong>{" "}
                        ({appt.dureeMin} min)
                      </div>
                      <div className="text-xs text-[#4B5563] dark:text-[#A1A6B8] mt-0.5 truncate">
                        {appt.school.gouvernorat} · {appt.contactNom || appt.school.directeurFondateur}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-[#ECEFF8] dark:bg-[#1E202B] font-extrabold text-[10px]">
                      {appt.statut}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelected(appt);
                      }}
                      className="text-xs font-extrabold text-[#6161FF] hover:underline"
                    >
                      Briefing →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== COMPLETE CRM MEETING BRIEF DRAWER ==================== */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full overflow-y-auto custom-scroll p-4 sm:p-6 space-y-5 shadow-2xl border-l border-slate-200 dark:border-slate-800 text-xs">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 flex items-start justify-between gap-3 py-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[10px]">
                    {TYPE_META[selected.type]?.label || selected.type}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
                    {selected.school.vague} · {selected.school.segmentCible}
                  </span>
                  <span className="font-mono text-slate-400">{selected.school.id}</span>
                </div>
                <h2 className="text-lg font-bold mt-1.5">{selected.school.nom}</h2>
                {selected.school.nomArabe !== "Non communiqué" && (
                  <div className="text-slate-500" dir="rtl">
                    {selected.school.nomArabe}
                  </div>
                )}
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Exact Time Slot Banner (Start -> End + Duration) */}
            {(() => {
              const s = new Date(selected.dateDebut);
              const e = new Date(s.getTime() + selected.dureeMin * 60_000);
              return (
                <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-blue-300 font-bold">
                      Créneau Confirmé (Heure de début → Heure de fin)
                    </div>
                    <div className="text-base font-bold mt-0.5 capitalize">
                      {s.toLocaleDateString("fr-FR", {
                        weekday: "long",
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}
                    </div>
                    <div className="font-mono text-emerald-400 font-bold text-sm mt-0.5">
                      {fmtHM(s)} → {fmtHM(e)} ({selected.dureeMin} min)
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={googleCalendarUrl(selected)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Google Calendar
                    </a>
                    <a
                      href={`/api/appointments/${selected.id}/ics`}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> .ics
                    </a>
                  </div>
                </div>
              );
            })()}

            {/* WHO AM I MEETING? — Complete Prospect Profile Card */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <User className="w-4 h-4 text-blue-600" /> Qui j&apos;ai en face — Briefing Établissement
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const sid = selected.schoolId;
                      setSelected(null);
                      onOpenSchool(sid);
                    }}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Fiche CRM →
                  </button>
                  {onCreateInvoice && (
                    <button
                      onClick={() => {
                        const sc = selected.school;
                        setSelected(null);
                        onCreateInvoice({
                          ...sc,
                          groupeScolaire: "",
                          region: "",
                          matriculeFiscalClient: "",
                          prioriteProspection: "Haute",
                          probabilite: 50,
                          prochainRappel: null,
                        });
                      }}
                      className="text-emerald-600 font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" /> Créer Devis
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">Directeur / Interlocuteur</div>
                  <div className="font-bold mt-0.5">
                    {selected.contactNom || selected.school.directeurFondateur || "Non communiqué"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">Cycle &amp; Programme</div>
                  <div className="font-bold mt-0.5">
                    {selected.school.cycleSecondaire} · {selected.school.tagProgramme} (~{selected.school.nbElevesNum} él.)
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">Plateforme actuelle détectée</div>
                  <div className="font-bold mt-0.5 text-sky-600 dark:text-sky-400">
                    {selected.school.plateformeEleve === "Oui"
                      ? `💻 ${selected.school.plateformeDetail}`
                      : "Aucune plateforme identifiée"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400">Potentiel Deal &amp; Offre Cible</div>
                  <div className="font-bold mt-0.5 text-emerald-600 dark:text-emerald-400 font-mono">
                    {formatTndClient(selected.school.montantEstimeMillimes)} ({selected.school.offreCible})
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" /> {selected.school.telephone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" /> {selected.school.email}
                </span>
                {selected.school.siteWeb !== "Non communiqué" && (
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-slate-400" /> {selected.school.siteWeb}
                  </span>
                )}
              </div>

              {/* Automatic Commercial Battlecard Angle */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Angle commercial recommandé pour ce RDV :</div>
                  <div className="mt-0.5">
                    {getBattlecardAngle(selected.school.plateformeDetail, selected.school.vague)}
                  </div>
                </div>
              </div>
            </div>

            {/* Editable Meeting Details + Notes / Compte-rendu */}
            <div className="space-y-3">
              <h3 className="font-bold text-sm">Détails du créneau, Notes &amp; Compte-rendu</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-500 block mb-1">Objet du RDV</label>
                  <input
                    value={selected.titre}
                    onChange={(e) => setSelected({ ...selected, titre: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Date &amp; heure de début</label>
                  <input
                    type="datetime-local"
                    value={fmtLocalDatetimeInput(new Date(selected.dateDebut))}
                    onChange={(e) =>
                      setSelected({ ...selected, dateDebut: new Date(e.target.value).toISOString() })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-500 block mb-1">Durée</label>
                    <select
                      value={selected.dureeMin}
                      onChange={(e) => setSelected({ ...selected, dureeMin: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value={30}>30 min</option>
                      <option value={45}>45 min</option>
                      <option value={60}>1h00</option>
                      <option value={90}>1h30</option>
                      <option value={120}>2h00</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Statut</label>
                    <select
                      value={selected.statut}
                      onChange={(e) =>
                        setSelected({
                          ...selected,
                          statut: e.target.value as AppointmentRecord["statut"],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                    >
                      <option value="PLANIFIE">Planifié</option>
                      <option value="CONFIRME">Confirmé</option>
                      <option value="REALISE">Réalisé ✅</option>
                      <option value="REPORTE">Reporté</option>
                      <option value="ANNULE">Annulé</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Interlocuteur rencontré</label>
                  <input
                    value={selected.contactNom}
                    onChange={(e) => setSelected({ ...selected, contactNom: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">
                    {selected.type === "DEMO_VISIO" ? "Lien Visio (Meet/Zoom)" : "Adresse exacte"}
                  </label>
                  <input
                    value={selected.lieuOuLien}
                    onChange={(e) => setSelected({ ...selected, lieuOuLien: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-500">
                      Notes de préparation &amp; Compte-rendu du rendez-vous
                    </label>
                    <button
                      type="button"
                      onClick={toggleVoiceDictation}
                      className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 text-[11px] transition ${
                        listening
                          ? "bg-rose-600 text-white animate-pulse"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white"
                      }`}
                    >
                      {listening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                      {listening ? "Écoute en cours..." : "Dicter (FR)"}
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    value={selected.notes}
                    onChange={(e) => setSelected({ ...selected, notes: e.target.value })}
                    placeholder="Objections soulevées, nombre d'élèves exact, budget validé, prochaines étapes..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent leading-relaxed"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={deleteSelected}
                  className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-500/10 font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-4 h-4" /> Supprimer
                </button>
                <button
                  onClick={saveSelectedDetail}
                  disabled={savingDetail}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> {savingDetail ? "Sauvegarde..." : "Enregistrer la fiche RDV"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOOKING MODAL ==================== */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={bookAppt}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" /> Planifier un Rendez-vous CRM
              </h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {!pickedSchool ? (
              <div className="space-y-2">
                <label className="text-slate-500 block font-semibold">Rechercher parmi les 660 écoles *</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    autoFocus
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder="Taper AMED, Bouebdelli, Sfax, المثالية..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                  {schoolOptions.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => {
                        setPickedSchool({
                          id: s.id,
                          nom: s.nom,
                          gouvernorat: s.gouvernorat,
                          adresse: s.adresse !== "Non communiqué" ? s.adresse : s.gouvernorat,
                          directeur: s.directeurFondateur !== "Non communiqué" ? s.directeurFondateur : "",
                        });
                        setLieuOuLien(s.adresse !== "Non communiqué" ? s.adresse : s.gouvernorat);
                        setContactNom(s.directeurFondateur !== "Non communiqué" ? s.directeurFondateur : "");
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                    >
                      <span className="font-semibold truncate">{s.nom}</span>
                      <span className="text-slate-400 shrink-0 ml-2">{s.gouvernorat}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-blue-800 dark:text-blue-300">{pickedSchool.nom}</div>
                  <div className="text-[11px] text-slate-500">
                    {pickedSchool.id} · {pickedSchool.gouvernorat}
                  </div>
                </div>
                <button type="button" onClick={() => setPickedSchool(null)} className="text-xs text-blue-600 hover:underline">
                  Changer
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">Type de RDV</label>
                <select
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as "DEMO_VISIO" | "VISITE_ECOLE" | "APPEL_QUALIF" | "SIGNATURE")
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value="VISITE_ECOLE">🏫 Visite sur place (École)</option>
                  <option value="DEMO_VISIO">💻 Démo Visio (Meet / Zoom)</option>
                  <option value="APPEL_QUALIF">📞 Appel Direction</option>
                  <option value="SIGNATURE">✍️ Signature Contrat</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Durée (Fin à {modalEndStr})</label>
                <select
                  value={dureeMin}
                  onChange={(e) => setDureeMin(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>1h00</option>
                  <option value={90}>1h30</option>
                  <option value={120}>2h00</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-500 block mb-1">Date &amp; heure de début *</label>
                <input
                  type="datetime-local"
                  required
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-500 block mb-1">Objet du rendez-vous *</label>
                <input
                  required
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Interlocuteur</label>
                <input
                  value={contactNom}
                  onChange={(e) => setContactNom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Adresse ou lien Visio</label>
                <input
                  value={lieuOuLien}
                  onChange={(e) => setLieuOuLien(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-500 block mb-1">Notes de préparation</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Points clés, offre ciblée, objections anticipées..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={autoOpenGcal}
                onChange={(e) => setAutoOpenGcal(e.target.checked)}
              />
              <span>Ouvrir automatiquement dans <strong>Google Calendar</strong> dès la confirmation</span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!pickedSchool}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold"
              >
                Confirmer le RDV
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
