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
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import EdugoLogo from "./EdugoLogo";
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

type TabId = "cockpit" | "crm" | "agenda" | "billing" | "cms" | "project";

export default function CommandCenterApp({ initialUser }: { initialUser: UserInfo }) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo>(initialUser);
  const [activeTab, setActiveTab] = useState<TabId>("cockpit");
  const [dark, setDark] = useState(false);
  const [showSec, setShowSec] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        setMobileMenuOpen(false);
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

  const navGroups: Array<{
    label: string;
    items: Array<{ id: TabId; label: string; badge?: string; Icon: typeof LayoutDashboard }>;
  }> = [
    {
      label: "Pilotage",
      items: [{ id: "cockpit", label: "Vue d'ensemble", Icon: LayoutDashboard }],
    },
    {
      label: "Croissance B2B",
      items: [
        { id: "crm", label: "Établissements", badge: "660", Icon: Building2 },
        { id: "agenda", label: "Agenda & Tournées", Icon: Calendar },
      ],
    },
    {
      label: "Finance & Commercial",
      items: [{ id: "billing", label: "Facturation & Fiscal", Icon: FileText }],
    },
    {
      label: "Contenu & Produit",
      items: [
        { id: "cms", label: "Studio CNP & CMS", badge: "201", Icon: BookOpen },
        { id: "project", label: "Roadmap Produit", Icon: Kanban },
      ],
    },
  ];

  const pageMeta: Record<TabId, { crumb: string; title: string; sub: string }> = {
    cockpit: {
      crumb: "Pilotage",
      title: "Vue d'ensemble",
      sub: "Synthèse direction : pipeline établissements, trésorerie TND, production CNP et feuille de route.",
    },
    crm: {
      crumb: "Croissance B2B",
      title: "Établissements",
      sub: "Base unifiée de 660 collèges et lycées privés tunisiens · Prospection par vagues et tunnel commercial.",
    },
    agenda: {
      crumb: "Croissance B2B",
      title: "Agenda & Tournées",
      sub: "Planification des démos et visites écoles, carte géolocalisée et synchronisation calendrier.",
    },
    billing: {
      crumb: "Finance & Commercial",
      title: "Facturation & Fiscalité",
      sub: "Devis, bons de commande, factures verrouillées, échéanciers multi-tranches et déclaration mensuelle Tunisie.",
    },
    cms: {
      crumb: "Contenu & Produit",
      title: "Studio CNP & CMS",
      sub: "Suivi éditorial des 201 manuels officiels CNP, découpage par chapitres, scripts et battlecards.",
    },
    project: {
      crumb: "Contenu & Produit",
      title: "Roadmap Produit",
      sub: "Pilotage des évolutions de l'application EDUGO synchronisé avec le calendrier commercial.",
    },
  };

  const currentMeta = pageMeta[activeTab];

  const sidebarContent = (
    <>
      <div className="space-y-5">
        {/* Brand */}
        <div className="flex items-center justify-between px-1.5 pt-0.5">
          <div className="flex items-center gap-2.5">
            <EdugoLogo size={32} />
            <div>
              <div className="font-bold text-[14px] leading-tight tracking-tight text-[#141519] dark:text-white">
                EDUGO
              </div>
              <div className="text-[10px] text-[#7A7D87] font-medium">Command Center</div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#636670]"
            aria-label="Fermer le menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Trigger */}
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setCmdOpen(true);
          }}
          className="w-full px-3 py-2 rounded-xl border border-[#E5E2DA] dark:border-[#21242E] bg-white dark:bg-[#14161D] text-xs text-[#7A7D87] flex items-center justify-between hover:border-[#C8C4BA] dark:hover:border-[#323645] transition shadow-[0_1px_2px_rgba(20,21,25,0.03)]"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> Rechercher…
          </span>
          <kbd className="px-1.5 py-0.5 rounded-md bg-[#F7F6F3] dark:bg-[#0B0C0F] border border-[#E5E2DA] dark:border-[#252834] font-mono text-[10px] text-[#636670]">
            ⌘K
          </kbd>
        </button>

        {/* Grouped Navigation */}
        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8E99]">
                {group.label}
              </div>
              {group.items.map(({ id, label, badge, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setActiveTab(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`relative w-full px-2.5 py-2 rounded-xl text-[13px] flex items-center justify-between gap-2 transition ${
                      isActive
                        ? "bg-white dark:bg-[#1A1D26] text-[#141519] dark:text-white font-semibold shadow-card border border-[#E5E2DA] dark:border-[#282C38]"
                        : "text-[#585B64] dark:text-[#969AA6] hover:bg-black/[0.035] dark:hover:bg-white/[0.04] hover:text-[#141519] dark:hover:text-white font-medium border border-transparent"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? "text-[#0F766E] dark:text-teal-400" : "text-[#8A8E99]"
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </span>
                    {badge && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                          isActive
                            ? "bg-[#F3F1EC] dark:bg-[#0E1015] text-[#2C2E35] dark:text-[#C9CDD6]"
                            : "text-[#8A8E99]"
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer: 2FA + User Profile */}
      <div className="space-y-2.5 pt-4 border-t border-[#E5E2DA] dark:border-[#1E212B]">
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setShowSec(true);
          }}
          className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#0F766E]/50 text-xs flex items-center justify-between transition"
        >
          <span className="inline-flex items-center gap-2 font-medium text-[#2C2E35] dark:text-[#D5D8E0]">
            <ShieldCheck className={`w-4 h-4 ${user.totpEnabled ? "text-[#0F766E]" : "text-amber-600"}`} />
            Sécurité &amp; Équipe
          </span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
              user.totpEnabled
                ? "bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
            }`}
          >
            {user.totpEnabled ? "2FA" : "Off"}
          </span>
        </button>

        <div className="flex items-center justify-between px-1.5 py-1 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#141519] dark:bg-[#F7F6F3] text-white dark:text-[#141519] text-[11px] font-bold flex items-center justify-center shrink-0">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#141519] dark:text-white truncate leading-tight">
                {user.name}
              </div>
              <div className="text-[10px] text-[#8A8E99] truncate">{user.role}</div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#636670] dark:text-[#969AA6]"
              title="Changer de thème"
            >
              {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-[#636670] hover:text-rose-600"
              title="Se déconnecter"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );

  const mobileBottomTabs: Array<{ id: TabId; label: string; Icon: typeof LayoutDashboard }> = [
    { id: "cockpit", label: "Aperçu", Icon: LayoutDashboard },
    { id: "crm", label: "Écoles", Icon: Building2 },
    { id: "agenda", label: "Agenda", Icon: Calendar },
    { id: "billing", label: "Finance", Icon: FileText },
    { id: "cms", label: "CNP", Icon: BookOpen },
    { id: "project", label: "Projet", Icon: Kanban },
  ];

  return (
    <div className="edugo-shell min-h-screen flex flex-col lg:flex-row bg-[#F7F6F3] dark:bg-[#0B0C0F] text-[#141519] dark:text-[#ECEEF2] max-w-full overflow-x-hidden">
      {/* Mobile Sticky Top Bar (< lg) */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2 bg-[#F7F6F3]/95 dark:bg-[#0B0C0F]/95 backdrop-blur border-b border-[#E5E2DA] dark:border-[#1E212B]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] shrink-0"
            aria-label="Ouvrir le menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <EdugoLogo size={26} />
          <div className="min-w-0">
            <div className="font-bold text-xs tracking-tight truncate">{currentMeta.title}</div>
            <div className="text-[10px] text-[#7A7D87] truncate">{currentMeta.crumb}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setCmdOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] text-[#585B64] dark:text-[#969AA6]"
            aria-label="Recherche globale"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              loadNotifications();
            }}
            className="relative min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] text-[#585B64] dark:text-[#969AA6]"
            aria-label="Alertes"
          >
            <Bell className="w-4 h-4" />
            {notifs.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                {notifs.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer (< lg) */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[276px] max-w-[85vw] h-full bg-[#F1EFEA] dark:bg-[#101217] border-r border-[#E5E2DA] dark:border-[#1E212B] flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar (lg+) */}
      <aside className="hidden lg:flex w-[252px] shrink-0 border-r border-[#E5E2DA] dark:border-[#1E212B] bg-[#F1EFEA] dark:bg-[#101217] flex-col justify-between p-4 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7 pb-28 lg:pb-8 space-y-4 sm:space-y-5 overflow-x-hidden max-w-[1600px] mx-auto w-full">
        {/* Clean Editorial Header */}
        <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#E5E2DA] dark:border-[#1E212B]">
          <div className="min-w-0 space-y-1">
            <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-medium text-[#8A8E99]">
              <span>EDUGO</span>
              <ChevronRight className="w-3 h-3" />
              <span>{currentMeta.crumb}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#141519] dark:text-white truncate">
              {currentMeta.title}
            </h1>
            <p className="text-xs text-[#636670] dark:text-[#8A8E99] line-clamp-2">{currentMeta.sub}</p>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs">
            <button
              onClick={() => {
                setNotifOpen((o) => !o);
                loadNotifications();
              }}
              className="relative px-3 py-1.5 rounded-xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] hover:border-[#C8C4BA] dark:hover:border-[#323645] inline-flex items-center gap-1.5 font-medium text-[#2C2E35] dark:text-[#D5D8E0] transition shadow-[0_1px_2px_rgba(20,21,25,0.03)]"
            >
              <Bell className="w-3.5 h-3.5 text-[#636670]" />
              <span>Notifications</span>
              {notifs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  {notifs.length}
                </span>
              )}
            </button>
            <span className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] font-mono text-[11px] text-[#636670] dark:text-[#8A8E99]">
              TND · Tunisie
            </span>
          </div>
        </header>

        {/* Responsive Notification Popover */}
        {notifOpen && (
          <div onClick={() => setNotifOpen(false)} className="fixed inset-0 z-40 bg-black/20 lg:bg-transparent">
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-x-3 top-14 sm:left-auto sm:right-8 sm:top-20 sm:w-96 rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#252834] shadow-elevated overflow-hidden text-xs"
            >
              <div className="px-4 py-3 border-b border-[#EEECE6] dark:border-[#21242E] flex items-center justify-between">
                <span className="font-semibold">Notifications ({notifs.length})</span>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="text-[#8A8E99] hover:text-[#141519] dark:hover:text-white"
                >
                  Fermer
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EFEA] dark:divide-[#1E212B]">
                {notifs.length === 0 ? (
                  <div className="p-6 text-center text-[#8A8E99]">
                    Aucune alerte en attente.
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
                      className="w-full text-left px-4 py-3 hover:bg-[#F7F6F3] dark:hover:bg-white/[0.03] flex items-start gap-2.5 transition"
                    >
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          n.level === "danger"
                            ? "text-rose-600"
                            : n.level === "warning"
                            ? "text-amber-600"
                            : "text-[#0F766E]"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#141519] dark:text-white truncate">{n.title}</div>
                        <div className="text-[11px] text-[#636670] dark:text-[#8A8E99] truncate">{n.detail}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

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

      {/* Mobile Bottom Navigation Bar (< lg) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#F7F6F3]/95 dark:bg-[#0B0C0F]/95 backdrop-blur border-t border-[#E5E2DA] dark:border-[#1E212B] grid grid-cols-6 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {mobileBottomTabs.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-xl text-[10px] font-semibold transition ${
                isActive
                  ? "text-[#141519] dark:text-white bg-white dark:bg-[#1A1D26] shadow-card"
                  : "text-[#7A7D87]"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-[#0F766E] dark:text-teal-400" : ""}`} />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Security & 2FA Modal */}
      {showSec && (
        <SecurityModal
          totpEnabled={user.totpEnabled}
          userRole={user.role}
          onClose={() => setShowSec(false)}
          onChanged={refreshUser}
        />
      )}

      {/* Cmd+K Global Command Palette */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#252834] shadow-elevated overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#EEECE6] dark:border-[#21242E] flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[#8A8E99]" />
              <input
                autoFocus
                value={cmdQ}
                onChange={(e) => setCmdQ(e.target.value)}
                placeholder="Rechercher une école, facture, RDV ou tâche…"
                className="flex-1 bg-transparent text-sm focus:outline-none focus:shadow-none"
              />
              <kbd className="text-[10px] font-mono text-[#8A8E99] px-1.5 py-0.5 rounded border border-[#E5E2DA] dark:border-[#252834]">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EFEA] dark:divide-[#1E212B] text-xs">
              {cmdResults.schools.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setCrmSelectedId(s.id);
                    setActiveTab("crm");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F7F6F3] dark:hover:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{s.nom}</div>
                    <div className="text-[11px] text-[#636670] dark:text-[#8A8E99] truncate">
                      {s.gouvernorat} · {s.delegation} · {s.vague}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#F3F1EC] dark:bg-[#1E212B] text-[#585B64] dark:text-[#969AA6] shrink-0">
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F7F6F3] dark:hover:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {inv.numero} — {inv.clientNom}
                    </div>
                    <div className="text-[11px] text-[#636670] dark:text-[#8A8E99] font-mono">
                      {inv.type} · {inv.statut} · {(inv.netAPayerMillimes / 1000).toFixed(3)} TND
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-400 shrink-0">
                    FINANCE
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F7F6F3] dark:hover:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{ap.titre}</div>
                    <div className="text-[11px] text-[#636670] dark:text-[#8A8E99]">
                      {ap.school.nom} · {new Date(ap.dateDebut).toLocaleDateString("fr-FR")}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#F3F1EC] dark:bg-[#1E212B] text-[#585B64] shrink-0">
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F7F6F3] dark:hover:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{t.titre}</div>
                    <div className="text-[11px] text-[#636670] dark:text-[#8A8E99]">
                      {t.epic} · {t.priorite} · {t.statut}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#F3F1EC] dark:bg-[#1E212B] text-[#585B64] shrink-0">
                    PROJET
                  </span>
                </button>
              ))}
              {cmdQ &&
                cmdResults.schools.length === 0 &&
                cmdResults.invoices.length === 0 &&
                cmdResults.appointments.length === 0 &&
                cmdResults.tasks.length === 0 && (
                  <div className="p-5 text-center text-[#8A8E99]">Aucun résultat trouvé.</div>
                )}
              {!cmdQ && (
                <div className="p-3.5 text-[#8A8E99] text-[11px]">
                  Accès instantané : essayez « Bouebdelli », « DEV-2026 », « Sfax » ou « D17 »
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
