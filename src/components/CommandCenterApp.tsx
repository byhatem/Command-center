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
    items: Array<{ id: TabId; label: string; badge?: string; accent: string; Icon: typeof LayoutDashboard }>;
  }> = [
    {
      label: "Espace de travail",
      items: [{ id: "cockpit", label: "Dashboard", accent: "#6161FF", Icon: LayoutDashboard }],
    },
    {
      label: "CRM & Croissance B2B",
      items: [
        { id: "crm", label: "CRM Écoles", badge: "660", accent: "#00C875", Icon: Building2 },
        { id: "agenda", label: "Agenda & Tournées", accent: "#A25DDC", Icon: Calendar },
      ],
    },
    {
      label: "Finance & Commercial",
      items: [{ id: "billing", label: "Facturation TN", accent: "#FDAB3D", Icon: FileText }],
    },
    {
      label: "Work OS · Contenu & Produit",
      items: [
        { id: "cms", label: "Studio CNP & CMS", badge: "201", accent: "#0086C0", Icon: BookOpen },
        { id: "project", label: "Roadmap & Projet", accent: "#E2445C", Icon: Kanban },
      ],
    },
  ];

  const pageMeta: Record<TabId, { crumb: string; title: string; sub: string; accent: string }> = {
    cockpit: {
      crumb: "EDUGO Work OS",
      title: "Dashboard Direction",
      sub: "Vue consolidée monday-style : pipeline B2B, trésorerie TND, santé production CNP et roadmap.",
      accent: "#6161FF",
    },
    crm: {
      crumb: "CRM & Croissance B2B",
      title: "CRM Établissements",
      sub: "660 écoles privées tunisiennes · Vagues colorées, entonnoir interactif, Kanban tactile et fiches complètes.",
      accent: "#00C875",
    },
    agenda: {
      crumb: "CRM & Croissance B2B",
      title: "Agenda & Tournées",
      sub: "Planning chronologique mobile, grille semaine synchronisée, carte RDV et Google Calendar.",
      accent: "#A25DDC",
    },
    billing: {
      crumb: "Finance & Commercial",
      title: "Facturation & Fiscalité",
      sub: "Devis, BC, factures conformes Tunisie, aperçu A4, règlements multi-tranches et déclaration mensuelle.",
      accent: "#FDAB3D",
    },
    cms: {
      crumb: "Work OS · Pédagogie",
      title: "Studio CNP · Mini-Projets & CMS",
      sub: "Pilotez chaque manuel CNP comme un mini-projet : groupes colorés, chapitres (subitems), dépendances, Gantt et CMS.",
      accent: "#0086C0",
    },
    project: {
      crumb: "Work OS · Produit",
      title: "Roadmap, Gantt & Dépendances",
      sub: "Tableaux groupés, Kanban tactile, frise Gantt avec gestion des dépendances et charge équipe.",
      accent: "#E2445C",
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
              <div className="font-extrabold text-[15px] leading-tight tracking-tight text-[#323338] dark:text-white flex items-center gap-1.5">
                <span>EDUGO</span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#6161FF]/12 text-[#6161FF] text-[9px] font-bold uppercase tracking-wider">
                  Work OS
                </span>
              </div>
              <div className="text-[10px] text-[#676879] dark:text-[#9699A6] font-medium">CRM · CMS · Projets</div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#676879]"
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
          className="w-full px-3 py-2 rounded-xl border border-[#E6E9EF] dark:border-[#30355B] bg-[#F6F7FB] dark:bg-[#181B34] text-xs text-[#676879] dark:text-[#9699A6] flex items-center justify-between hover:border-[#6161FF]/50 transition"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#6161FF]" /> Recherche rapide…
          </span>
          <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] font-mono text-[10px] text-[#676879]">
            ⌘K
          </kbd>
        </button>

        {/* Grouped Navigation */}
        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.07em] text-[#9699A6]">
                {group.label}
              </div>
              {group.items.map(({ id, label, badge, accent, Icon }) => {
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
                        ? "bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#323338] dark:text-white font-bold"
                        : "text-[#4B4E69] dark:text-[#B0B4C8] hover:bg-[#F6F7FB] dark:hover:bg-white/[0.05] hover:text-[#323338] dark:hover:text-white font-medium"
                    }`}
                  >
                    {isActive && (
                      <span
                        style={{ backgroundColor: accent }}
                        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full"
                      />
                    )}
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <span
                        style={{ backgroundColor: isActive ? accent : `${accent}20`, color: isActive ? "#fff" : accent }}
                        className="w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 transition"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{label}</span>
                    </span>
                    {badge && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          isActive
                            ? "bg-white dark:bg-[#181B34] text-[#6161FF]"
                            : "bg-[#F6F7FB] dark:bg-[#181B34] text-[#676879] dark:text-[#9699A6]"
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
      <div className="space-y-2.5 pt-4 border-t border-[#E6E9EF] dark:border-[#30355B]">
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setShowSec(true);
          }}
          className="w-full px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#181B34] border border-[#E6E9EF] dark:border-[#30355B] hover:border-[#6161FF]/50 text-xs flex items-center justify-between transition"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-[#323338] dark:text-[#D5D8E0]">
            <ShieldCheck className={`w-4 h-4 ${user.totpEnabled ? "text-[#00C875]" : "text-[#FDAB3D]"}`} />
            Sécurité &amp; Équipe
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              user.totpEnabled
                ? "bg-[#00C875]/15 text-[#00995A] dark:text-[#00C875]"
                : "bg-[#FDAB3D]/20 text-[#B86E00] dark:text-[#FDAB3D]"
            }`}
          >
            {user.totpEnabled ? "2FA ✓" : "Off"}
          </span>
        </button>

        <div className="flex items-center justify-between px-1.5 py-1 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#6161FF] text-white text-[11px] font-bold flex items-center justify-center shrink-0 shadow-sm">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[#323338] dark:text-white truncate leading-tight">
                {user.name}
              </div>
              <div className="text-[10px] text-[#676879] dark:text-[#9699A6] truncate">{user.role}</div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-white/10 text-[#676879] dark:text-[#9699A6]"
              title="Changer de thème"
            >
              {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg hover:bg-[#E2445C]/10 text-[#676879] hover:text-[#E2445C]"
              title="Se déconnecter"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );

  const mobileBottomTabs: Array<{ id: TabId; label: string; accent: string; Icon: typeof LayoutDashboard }> = [
    { id: "cockpit", label: "Board", accent: "#6161FF", Icon: LayoutDashboard },
    { id: "crm", label: "CRM", accent: "#00C875", Icon: Building2 },
    { id: "agenda", label: "Agenda", accent: "#A25DDC", Icon: Calendar },
    { id: "billing", label: "Finance", accent: "#FDAB3D", Icon: FileText },
    { id: "cms", label: "CNP", accent: "#0086C0", Icon: BookOpen },
    { id: "project", label: "Projet", accent: "#E2445C", Icon: Kanban },
  ];

  return (
    <div className="edugo-shell min-h-screen flex flex-col lg:flex-row bg-[#F6F7FB] dark:bg-[#181B34] text-[#323338] dark:text-[#EEF0FA] max-w-full overflow-x-hidden">
      {/* Mobile Sticky Top Bar (< lg) */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2 bg-white/95 dark:bg-[#1C203D]/95 backdrop-blur border-b border-[#E6E9EF] dark:border-[#30355B] shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] shrink-0"
            aria-label="Ouvrir le menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <EdugoLogo size={26} />
          <div className="min-w-0">
            <div className="font-bold text-xs tracking-tight truncate flex items-center gap-1.5">
              <span style={{ backgroundColor: currentMeta.accent }} className="w-2 h-2 rounded-full shrink-0" />
              <span className="truncate">{currentMeta.title}</span>
            </div>
            <div className="text-[10px] text-[#676879] dark:text-[#9699A6] truncate">{currentMeta.crumb}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setCmdOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
            aria-label="Recherche globale"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              loadNotifications();
            }}
            className="relative min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] text-[#4B4E69] dark:text-[#B0B4C8]"
            aria-label="Alertes"
          >
            <Bell className="w-4 h-4" />
            {notifs.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E2445C] text-white text-[9px] font-bold flex items-center justify-center">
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
          className="lg:hidden fixed inset-0 z-50 bg-[#181B34]/55 backdrop-blur-[2px] flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[280px] max-w-[86vw] h-full bg-white dark:bg-[#1C203D] border-r border-[#E6E9EF] dark:border-[#30355B] flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar (lg+) */}
      <aside className="hidden lg:flex w-[256px] shrink-0 border-r border-[#E6E9EF] dark:border-[#30355B] bg-white dark:bg-[#1C203D] flex-col justify-between p-4 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-6 pb-28 lg:pb-8 space-y-4 sm:space-y-5 overflow-x-hidden max-w-[1640px] mx-auto w-full">
        {/* monday.com-style Board Header */}
        <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#E6E9EF] dark:border-[#30355B]">
          <div className="min-w-0 space-y-1">
            <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">
              <span style={{ backgroundColor: currentMeta.accent }} className="w-2 h-2 rounded-full" />
              <span>{currentMeta.crumb}</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-[#323338] dark:text-white">{currentMeta.title}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#323338] dark:text-white truncate">
              {currentMeta.title}
            </h1>
            <p className="text-xs text-[#676879] dark:text-[#9699A6] line-clamp-2">{currentMeta.sub}</p>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs">
            <button
              onClick={() => {
                setNotifOpen((o) => !o);
                loadNotifications();
              }}
              className="relative px-3.5 py-2 rounded-xl bg-white dark:bg-[#212542] border border-[#E6E9EF] dark:border-[#30355B] hover:border-[#6161FF]/50 inline-flex items-center gap-2 font-semibold text-[#323338] dark:text-white transition shadow-card"
            >
              <Bell className="w-3.5 h-3.5 text-[#6161FF]" />
              <span>Alertes</span>
              {notifs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#E2445C] text-white text-[10px] font-bold">
                  {notifs.length}
                </span>
              )}
            </button>
            <span className="px-3 py-2 rounded-xl bg-[#ECEEFF] dark:bg-[#6161FF]/15 text-[#6161FF] dark:text-[#A5A6FF] font-mono text-[11px] font-bold">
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
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#1C203D]/95 backdrop-blur border-t border-[#E6E9EF] dark:border-[#30355B] grid grid-cols-6 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(24,27,52,0.06)]">
        {mobileBottomTabs.map(({ id, label, accent, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-xl text-[10px] font-bold transition ${
                isActive
                  ? "text-[#323338] dark:text-white bg-[#ECEEFF] dark:bg-[#6161FF]/25"
                  : "text-[#676879] dark:text-[#9699A6]"
              }`}
            >
              {isActive && (
                <span
                  style={{ backgroundColor: accent }}
                  className="absolute top-0 inset-x-3 h-0.5 rounded-b-full"
                />
              )}
              <Icon className="w-4 h-4" style={{ color: isActive ? accent : undefined }} />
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
