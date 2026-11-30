"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  MapPin,
  Plus,
  Clock,
  Video,
  Building2,
  Phone,
  CheckCircle2,
  Download,
  Trash2,
  Search,
  X,
} from "lucide-react";
import type { SchoolItem } from "./CrmView";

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
    gouvernorat: string;
    delegation: string;
    adresse: string;
    latitude: number;
    longitude: number;
    vague: string;
    stage: string;
    telephone: string;
    directeurFondateur: string;
  };
}

const MAP_LON_MIN = 7.35;
const MAP_LON_MAX = 11.75;
const MAP_LAT_MIN = 30.05;
const MAP_LAT_MAX = 37.55;

function project(lon: number, lat: number): [number, number] {
  return [
    30 + ((lon - MAP_LON_MIN) / (MAP_LON_MAX - MAP_LON_MIN)) * 440,
    20 + ((MAP_LAT_MAX - lat) / (MAP_LAT_MAX - MAP_LAT_MIN)) * 620,
  ];
}

const TYPE_META: Record<string, { label: string; color: string }> = {
  VISITE_ECOLE: { label: "🏫 Visite sur place", color: "#2563eb" },
  DEMO_VISIO: { label: "💻 Démo Visio", color: "#7c3aed" },
  APPEL_QUALIF: { label: "📞 Appel Direction", color: "#0ea5e9" },
  SIGNATURE: { label: "✍️ Signature Contrat", color: "#10b981" },
};

export default function AgendaView({
  prefillSchool,
  onClearPrefill,
  onOpenSchool,
}: {
  prefillSchool?: SchoolItem | null;
  onClearPrefill: () => void;
  onOpenSchool: (schoolId: string) => void;
}) {
  const [items, setItems] = useState<AppointmentRecord[]>([]);
  const [scope, setScope] = useState<"all" | "upcoming" | "today" | "week">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState("");

  // Booking form state
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolOptions, setSchoolOptions] = useState<SchoolItem[]>([]);
  const [pickedSchool, setPickedSchool] = useState<{ id: string; nom: string; gouvernorat: string; adresse: string; directeur: string } | null>(null);
  const [titre, setTitre] = useState("Démo live EDUGO (LMS Interactif CNP)");
  const [type, setType] = useState<"DEMO_VISIO" | "VISITE_ECOLE" | "APPEL_QUALIF" | "SIGNATURE">("VISITE_ECOLE");
  const [dateDebut, setDateDebut] = useState(() => {
    const d = new Date(Date.now() + 86400 * 1000);
    d.setHours(10, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [dureeMin, setDureeMin] = useState(45);
  const [lieuOuLien, setLieuOuLien] = useState("");
  const [contactNom, setContactNom] = useState("");
  const [notes, setNotes] = useState("");

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  };

  const loadAppts = useCallback(async () => {
    const res = await fetch(`/api/appointments?scope=${scope}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, [scope]);

  useEffect(() => {
    loadAppts();
  }, [loadAppts]);

  useEffect(() => {
    if (prefillSchool) {
      setPickedSchool({
        id: prefillSchool.id,
        nom: prefillSchool.nom,
        gouvernorat: prefillSchool.gouvernorat,
        adresse: prefillSchool.adresse !== "Non communiqué" ? prefillSchool.adresse : prefillSchool.gouvernorat,
        directeur: prefillSchool.directeurFondateur !== "Non communiqué" ? prefillSchool.directeurFondateur : "",
      });
      setLieuOuLien(prefillSchool.adresse !== "Non communiqué" ? prefillSchool.adresse : prefillSchool.gouvernorat);
      setContactNom(prefillSchool.directeurFondateur !== "Non communiqué" ? prefillSchool.directeurFondateur : "");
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
    }, 150);
    return () => clearTimeout(t);
  }, [showModal, schoolSearch]);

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
      setShowModal(false);
      setNotes("");
      notify("Rendez-vous booké ! École avancée en « Démo planifiée » sur le Kanban.");
      loadAppts();
    }
  }

  async function updateStatut(id: string, statut: string) {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });
    if (res.ok) {
      notify(`Statut RDV → ${statut}`);
      loadAppts();
    }
  }

  async function removeAppt(id: string) {
    await fetch(`/api/appointments/${id}`, { method: "DELETE" });
    notify("Rendez-vous supprimé.");
    loadAppts();
  }

  const activeItems = items.filter((i) => i.statut !== "ANNULE");
  const visitesCount = activeItems.filter((i) => i.type === "VISITE_ECOLE").length;
  const visioCount = activeItems.filter((i) => i.type === "DEMO_VISIO").length;
  const doneCount = activeItems.filter((i) => i.statut === "REALISE").length;

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Top KPI & Scope Controls */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: `Tous les RDV (${items.length})` },
            { id: "today", label: "Aujourd'hui" },
            { id: "week", label: "7 prochains jours" },
            { id: "upcoming", label: "À venir" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setScope(s.id as "all" | "upcoming" | "today" | "week")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                scope === s.id
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-slate-500">
            🏫 <strong>{visitesCount}</strong> terrain · 💻 <strong>{visioCount}</strong> visio · ✅{" "}
            <strong>{doneCount}</strong> réalisé(s)
          </span>
          <button
            onClick={() => setShowModal(true)}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Booker un RDV
          </button>
        </div>
      </div>

      {/* Split Layout: Left = Interactive Geolocated RDV Map of Tunisia | Right = Chronological Agenda Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* MAP OF PLACED APPOINTMENTS */}
        <div className="xl:col-span-6 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-600" /> Carte des Rendez-vous Placés (Tournées Tunisie)
              </h3>
              <p className="text-xs text-slate-500">
                Points numérotés dans l&apos;ordre chronologique de vos RDV confirmés/planifiés
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 font-bold">
              {activeItems.length} RDV géolocalisé(s)
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 mt-3 p-3">
            <svg viewBox="0 0 500 660" className="w-full max-w-[420px] h-[500px]">
              <path
                d="M159,66 L195,55 L245,42 L285,35 L302,48 L308,74 L335,76 L365,55 L384,65 L370,96 L342,112 L338,140 L356,162 L378,186 L376,216 L360,256 L336,288 L306,310 L300,340 L330,360 L374,368 L398,396 L416,422 L398,465 L365,505 L330,545 L292,598 L266,625 L244,580 L236,520 L216,470 L176,432 L120,390 L76,348 L92,310 L132,276 L142,232 L138,176 L142,126 Z"
                className="fill-slate-200/80 dark:fill-slate-800/80 stroke-slate-400 dark:stroke-slate-600"
                strokeWidth="1.5"
              />

              {/* Route polyline connecting chronological appointments */}
              {activeItems.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="1.8"
                  strokeDasharray="5,5"
                  opacity="0.55"
                  points={activeItems
                    .map((a) => project(a.school.longitude, a.school.latitude).join(","))
                    .join(" ")}
                />
              )}

              {/* Numbered Appointment Pins */}
              {activeItems.map((appt, idx) => {
                const [cx, cy] = project(appt.school.longitude, appt.school.latitude);
                const col =
                  appt.statut === "REALISE"
                    ? "#10b981"
                    : TYPE_META[appt.type]?.color || "#2563eb";
                const isSel = selectedId === appt.id;
                return (
                  <g
                    key={appt.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(appt.id)}
                  >
                    {isSel && (
                      <circle cx={cx} cy={cy} r="17" fill={col} opacity="0.22" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSel ? "11.5" : "9.5"}
                      fill={col}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      {idx + 1}
                    </text>
                    <title>
                      {`#${idx + 1} ${appt.school.nom} (${appt.school.gouvernorat}) — ${new Date(
                        appt.dateDebut
                      ).toLocaleString("fr-FR")}`}
                    </title>
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 mt-2">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Visite École</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-violet-600" /> Démo Visio</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Appel</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Réalisé / Signature</span>
            </div>
          </div>
        </div>

        {/* CHRONOLOGICAL AGENDA LIST */}
        <div className="xl:col-span-6 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col max-h-[610px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-500" /> Agenda des Rendez-vous ({items.length})
            </h3>
            <span className="text-[11px] text-slate-400">Export .ics compatible Apple &amp; Google Calendar</span>
          </div>

          <div className="mt-3 space-y-2.5 overflow-y-auto custom-scroll flex-1 pr-1">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <div>Aucun rendez-vous sur cette période.</div>
                <button
                  onClick={() => setShowModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  + Booker votre premier RDV
                </button>
              </div>
            ) : (
              items.map((appt, idx) => {
                const dt = new Date(appt.dateDebut);
                const isSel = selectedId === appt.id;
                return (
                  <div
                    key={appt.id}
                    onClick={() => setSelectedId(appt.id)}
                    className={`p-3.5 rounded-xl border transition cursor-pointer space-y-2 text-xs ${
                      isSel
                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-bold text-sm leading-tight">{appt.school.nom}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {dt.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" })} à{" "}
                              {dt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} ({appt.dureeMin} min)
                            </span>
                            <span>· {appt.school.gouvernorat}</span>
                          </div>
                        </div>
                      </div>

                      <select
                        value={appt.statut}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => updateStatut(appt.id, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                      >
                        <option value="PLANIFIE">Planifié</option>
                        <option value="CONFIRME">Confirmé</option>
                        <option value="REALISE">Réalisé ✅</option>
                        <option value="REPORTE">Reporté</option>
                        <option value="ANNULE">Annulé</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium">
                        {TYPE_META[appt.type]?.label || appt.type}
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">{appt.titre}</span>
                    </div>

                    <div className="text-[11px] text-slate-500 space-y-0.5">
                      {appt.contactNom && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3" /> Contact : <strong>{appt.contactNom}</strong>{" "}
                          {appt.school.telephone !== "Non communiqué" ? `(${appt.school.telephone})` : ""}
                        </div>
                      )}
                      {appt.lieuOuLien && (
                        <div className="flex items-center gap-1.5">
                          {appt.type === "DEMO_VISIO" ? <Video className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                          <span>{appt.lieuOuLien}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onOpenSchool(appt.schoolId)}
                          className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                        >
                          Ouvrir fiche CRM
                        </button>
                        <a
                          href={`/api/appointments/${appt.id}/ics`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 font-semibold"
                        >
                          <Download className="w-3 h-3" /> Calendrier .ics
                        </a>
                      </div>
                      <button
                        onClick={() => removeAppt(appt.id)}
                        className="text-slate-400 hover:text-rose-500"
                        title="Supprimer RDV"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* BOOKING MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={bookAppt}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" /> Booker un Rendez-vous Prospect
              </h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pick school among 660 */}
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
                <button
                  type="button"
                  onClick={() => setPickedSchool(null)}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Changer
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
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
                <label className="text-slate-500 block mb-1">Durée (minutes)</label>
                <select
                  value={dureeMin}
                  onChange={(e) => setDureeMin(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>1 heure</option>
                  <option value={90}>1h30</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-slate-500 block mb-1">Date &amp; heure *</label>
                <input
                  type="datetime-local"
                  required
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="text-slate-500 block mb-1">Objet du rendez-vous *</label>
                <input
                  required
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Interlocuteur / Directeur</label>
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
              <div className="col-span-2">
                <label className="text-slate-500 block mb-1">Notes de préparation</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Points clés à présenter (ex: Pack Pilote 9ème & Bac, neutralité vs Noor...)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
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
