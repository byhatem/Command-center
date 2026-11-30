"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Calendar,
  FileText,
  BookOpen,
  Kanban,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  Search,
  Bell,
  AlertTriangle,
} from "lucide-react";
import CockpitView from "./CockpitView";
import CrmView, { type SchoolItem } from "./CrmView";
import AgendaView from "./AgendaView";
import BillingView from "./BillingView";
import CmsFormationsView from "./CmsFormationsView";
import ProjectView from "./ProjectView";
import SecurityModal from "./SecurityModal";

interface UserInfo {
  id: string;
  email: string;
  name: string;
  role: string;
  totpEnabled: boolean;
}

export default function CommandCenterApp({ initialUser }: { initialUser: UserInfo }) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo>(initialUser);
  const [activeTab, setActiveTab] = useState<"cockpit" | "crm" | "agenda" | "billing" | "cms" | "project">("cockpit");
  const [dark, setDark] = useState(false);
  const [showSec, setShowSec] = useState(false);

  // Cross-module bridges
  const [prefillSchool, setPrefillSchool] = useState<SchoolItem | null>(null);
  const [prefillApptSchool, setPrefillApptSchool] = useState<SchoolItem | null>(null);
  const [crmSelectedId, setCrmSelectedId] = useState<string | null>(null);

  // Cmd+K Global Multi-Entity Search Palette
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQ, setCmdQ] = useState("");
  const [cmdResults, setCmdResults] = useState<{
    schools: Array<{ id: string; nom: string; gouvernorat: string; delegation: string; vague: string }>;
    invoices: Array<{ id: string; numero: string; type: string; statut: string; clientNom: string; netAPayerMillimes: number }>;
    appointments: Array<{ id: string; titre: string; dateDebut: string; school: { nom: string } }>;
    tasks: Array<{ id: string; titre: string; epic: string; priorite: string; statut: string }>;
  }>({ schools: [], invoices: [], appointments: [], tasks: [] });

  // Live Notification Center
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<
    Array<{
      id: string;
      level: "danger" | "warning" | "info";
      category: string;
      title: string;
      detail: string;
      targetTab: "billing" | "crm" | "agenda" | "project";
      entityId?: string;
    }>
  >([]);

  async function loadNotifications() {
    const res = await fetch("/api/notifications");
    if (res.ok) {
      const d = await res.json();
      setNotifs(d.items || []);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, [activeTab]);

  useEffect(() => {
    const saved = localStorage.getItem("edugo-theme");
    if (saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      setDark(true);
      document.documentElement.classList.add("dark");
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!cmdOpen || !cmdQ.trim()) {
      setCmdResults({ schools: [], invoices: [], appointments: [], tasks: [] });
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(cmdQ)}`);
      if (res.ok) {
        setCmdResults(await res.json());
      }
    }, 140);
    return () => clearTimeout(t);
  }, [cmdOpen, cmdQ]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("edugo-theme", next ? "dark" : "light");
  }

  async function refreshUser() {
    const res = await fetch("/api/auth/me");
    if (res.ok) {
      const d = await res.json();
      if (d.user) setUser(d.user);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { id: "cockpit", label: "Cockpit Direction", Icon: LayoutDashboard },
    { id: "crm", label: "CRM & Vagues (660)", Icon: Building2 },
    { id: "agenda", label: "Agenda & Carte RDV", Icon: Calendar },
    { id: "billing", label: "Facturation & Offres", Icon: FileText },
    { id: "cms", label: "CMS & Formations (201)", Icon: BookOpen },
    { id: "project", label: "Mode Projet App", Icon: Kanban },
  ] as const;

  const pageMeta = {
    cockpit: { title: "Cockpit Direction EDUGO", sub: "Vue unifiée : Pipeline 660 écoles, CA TND, Formations CNP & Roadmap App existante" },
    crm: { title: "CRM Prospects & Prospection par Vagues", sub: "660 collèges & lycées privés tunisiens · Tunnel Kanban 7 étapes · Carte de Tunisie" },
    agenda: { title: "Agenda & Carte des Rendez-vous Placés", sub: "Bookez vos démos/visites écoles, visualisez votre tournée numérotée sur la carte et exportez vers Apple/Google Calendar (.ics)" },
    billing: { title: "Facturation & Gestion Commerciale (Tunisie)", sub: "Devis → Bon de Commande → Facture verrouillée → Avoir · Conforme Loi de Finances (TND millimes, TVA, Timbre, RS)" },
    cms: { title: "CMS Commercial & Studio Formations CNP", sub: "201 manuels officiels CNP + 32 Battlecards concurrentielles + Scripts & Offres" },
    project: { title: "Mode Projet — Pilotage App EDUGO Existante", sub: "Roadmap priorisée P0/P1/P2 synchronisée avec vos vagues commerciales" },
  }[activeTab];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090e1a] text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 text-white font-black text-lg flex items-center justify-center shadow-sm">
              E
            </div>
            <div>
              <div className="font-extrabold text-sm tracking-tight">EDUGO</div>
              <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Command Center</div>
            </div>
          </div>

          <button
            onClick={() => setCmdOpen(true)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 flex items-center justify-between hover:border-blue-500 transition"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5" /> Recherche rapide...
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
              ⌘K
            </kbd>
          </button>

          <nav className="space-y-1">
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ${
                  activeTab === id
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Bottom User + 2FA + Theme */}
        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setShowSec(true)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-xs flex items-center justify-between transition"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className={`w-4 h-4 ${user.totpEnabled ? "text-emerald-500" : "text-amber-500"}`} />
              Sécurité 2FA
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                user.totpEnabled
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              }`}
            >
              {user.totpEnabled ? "ACTIVE" : "À ACTIVER"}
            </span>
          </button>

          <div className="flex items-center justify-between px-2 py-1 text-xs">
            <div className="min-w-0">
              <div className="font-bold truncate">{user.name}</div>
              <div className="text-[10px] text-slate-500 truncate">{user.role}</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={toggleTheme}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title="Mode Clair / Sombre"
              >
                {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={logout}
                className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-500 hover:text-rose-500"
                title="Déconnexion"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-6 space-y-5 overflow-x-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{pageMeta.title}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{pageMeta.sub}</p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 relative">
            <button
              onClick={() => {
                setNotifOpen((o) => !o);
                loadNotifications();
              }}
              className="relative px-2.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 inline-flex items-center gap-1.5 font-sans font-semibold text-xs text-slate-700 dark:text-slate-200 transition"
              title="Centre d'alertes & notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alertes</span>
              {notifs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  {notifs.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-10 z-40 w-80 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden font-sans text-xs">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold">Centre de Notifications ({notifs.length})</span>
                  <button onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-600">
                    Fermer
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {notifs.length === 0 ? (
                    <div className="p-5 text-center text-slate-500">
                      Aucune alerte urgente. Tout est sous contrôle !
                    </div>
                  ) : (
                    notifs.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          if (n.targetTab === "crm" && n.entityId) setCrmSelectedId(n.entityId);
                          setActiveTab(n.targetTab);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-start gap-2.5"
                      >
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            n.level === "danger"
                              ? "text-rose-500"
                              : n.level === "warning"
                              ? "text-amber-500"
                              : "text-blue-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-slate-100 truncate">{n.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">{n.detail}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              🇹🇳 TND · Millimes · Loi de Finances
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-semibold">
              OWASP · RBAC
            </span>
          </div>
        </header>

        {activeTab === "cockpit" && <CockpitView onNavigate={setActiveTab} />}
        {activeTab === "crm" && (
          <CrmView
            initialSelectedId={crmSelectedId}
            onCreateInvoiceForSchool={(school) => {
              setPrefillSchool(school);
              setActiveTab("billing");
            }}
            onBookAppointmentForSchool={(school) => {
              setPrefillApptSchool(school);
              setActiveTab("agenda");
            }}
          />
        )}
        {activeTab === "agenda" && (
          <AgendaView
            prefillSchool={prefillApptSchool}
            onClearPrefill={() => setPrefillApptSchool(null)}
            onOpenSchool={(schoolId) => {
              setCrmSelectedId(schoolId);
              setActiveTab("crm");
            }}
            onCreateInvoice={(school) => {
              setPrefillSchool(school);
              setActiveTab("billing");
            }}
          />
        )}
        {activeTab === "billing" && (
          <BillingView prefillSchool={prefillSchool} onClearPrefill={() => setPrefillSchool(null)} />
        )}
        {activeTab === "cms" && <CmsFormationsView />}
        {activeTab === "project" && <ProjectView />}
      </main>

      {/* Security & 2FA Modal */}
      {showSec && (
        <SecurityModal
          totpEnabled={user.totpEnabled}
          userRole={user.role}
          onClose={() => setShowSec(false)}
          onChanged={refreshUser}
        />
      )}

      {/* Cmd+K Command Palette */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-24 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={cmdQ}
                onChange={(e) => setCmdQ(e.target.value)}
                placeholder="Rechercher école (660), facture (FAC/DEV), RDV ou tâche projet..."
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {cmdResults.schools.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setCrmSelectedId(s.id);
                    setActiveTab("crm");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">🏫 {s.nom}</div>
                    <div className="text-[11px] text-slate-500">
                      {s.gouvernorat} · {s.delegation} · {s.vague}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {s.id}
                  </span>
                </button>
              ))}
              {cmdResults.invoices.map((inv) => (
                <button
                  key={inv.id}
                  onClick={() => {
                    setActiveTab("billing");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">🧾 {inv.numero} — {inv.clientNom}</div>
                    <div className="text-[11px] text-slate-500">
                      {inv.type} · {inv.statut} · {(inv.netAPayerMillimes / 1000).toFixed(3)} TND
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600">
                    FACTURATION
                  </span>
                </button>
              ))}
              {cmdResults.appointments.map((ap) => (
                <button
                  key={ap.id}
                  onClick={() => {
                    setActiveTab("agenda");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">📅 {ap.titre}</div>
                    <div className="text-[11px] text-slate-500">
                      {ap.school.nom} · {new Date(ap.dateDebut).toLocaleDateString("fr-FR")}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-violet-500/10 text-violet-600">
                    AGENDA
                  </span>
                </button>
              ))}
              {cmdResults.tasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveTab("project");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">⚙️ {t.titre}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.epic} · {t.priorite} · {t.statut}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-600">
                    PROJET
                  </span>
                </button>
              ))}
              {cmdQ &&
                cmdResults.schools.length === 0 &&
                cmdResults.invoices.length === 0 &&
                cmdResults.appointments.length === 0 &&
                cmdResults.tasks.length === 0 && (
                  <div className="p-4 text-center text-slate-400">Aucun résultat trouvé.</div>
                )}
              {!cmdQ && (
                <div className="p-3 text-slate-400 text-[11px]">
                  Recherche globale instantanée : essayez « Bouebdelli », « DEV-2026 », « Sfax » ou « D17 »
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
