"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutGrid,
  Target,
  GraduationCap,
  CalendarRange,
  Receipt,
  BookMarked,
  FolderKanban,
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
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
} from "lucide-react";
import EdugoLogo from "./EdugoLogo";
import CockpitView from "./CockpitView";
import CrmView, { type SchoolItem } from "./CrmView";
import AgendaView from "./AgendaView";
import BillingView from "./BillingView";
import CmsFormationsView from "./CmsFormationsView";
import ProjectView from "./ProjectView";
import OkrsView from "./OkrsView";
import SecurityModal from "./SecurityModal";

interface UserInfo {
  id: string;
  email: string;
  name: string;
  role: string;
  totpEnabled: boolean;
}

type TabId = "cockpit" | "okrs" | "crm" | "agenda" | "billing" | "cms" | "project";

export default function CommandCenterApp({ initialUser }: { initialUser: UserInfo }) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo>(initialUser);
  const [activeTab, setActiveTab] = useState<TabId>("cockpit");
  const [dark, setDark] = useState(false);
  const [showSec, setShowSec] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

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
        setQuickCreateOpen(false);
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
    items: Array<{ id: TabId; label: string; badge?: string; accent: string; Icon: typeof LayoutGrid }>;
  }> = [
    {
      label: "Espace de travail",
      items: [
        { id: "cockpit", label: "Dashboard", accent: "#6161FF", Icon: LayoutGrid },
        { id: "okrs", label: "Objectifs & OKRs", badge: "LIVE", accent: "#FF642E", Icon: Target },
      ],
    },
    {
      label: "CRM & Croissance B2B",
      items: [
        { id: "crm", label: "CRM Écoles", badge: "660", accent: "#00C875", Icon: GraduationCap },
        { id: "agenda", label: "Agenda & Tournées", accent: "#A25DDC", Icon: CalendarRange },
      ],
    },
    {
      label: "Finance & Commercial",
      items: [{ id: "billing", label: "Facturation TN", accent: "#FDAB3D", Icon: Receipt }],
    },
    {
      label: "Work OS · Contenu & Produit",
      items: [
        { id: "cms", label: "Studio CNP & CMS", badge: "201", accent: "#0086C0", Icon: BookMarked },
        { id: "project", label: "Roadmap & Gantt", accent: "#E2445C", Icon: FolderKanban },
      ],
    },
  ];

  const pageMeta: Record<TabId, { crumb: string; title: string; sub: string; accent: string }> = {
    cockpit: {
      crumb: "EDUGO Work OS",
      title: "Dashboard Direction",
      sub: "Graphiques live, pipeline B2B, trésorerie TND, santé production CNP et roadmap produit.",
      accent: "#6161FF",
    },
    okrs: {
      crumb: "Stratégie & Pilotage Direction",
      title: "Objectifs Business & OKRs",
      sub: "Fixez vos cibles CA mensuel/trimestriel et signatures écoles — suivi automatique en direct sur vos données CRM & Finance.",
      accent: "#FF642E",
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
      sub: "Pilotez chaque manuel CNP comme un mini-projet : groupes colorés, subitems chapitres, dépendances, Gantt et CMS.",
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

  const renderSidebarInner = (compact: boolean, isMobileDrawer = false) => (
    <>
      <div className="space-y-4">
        {/* Brand Row — Logo NEVER overlapped by any close/collapse button */}
        <div
          className={`flex items-center ${
            compact ? "justify-center" : "justify-between"
          } gap-3 px-1 pt-0.5`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0">
              <EdugoLogo size={compact ? 36 : 34} />
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="font-display font-extrabold text-[15px] leading-tight tracking-tight text-[#323338] dark:text-white flex items-center gap-1.5">
                  <span>EDUGO</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#6161FF]/15 text-[#6161FF] text-[9px] font-bold uppercase tracking-wider">
                    OS
                  </span>
                </div>
                <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-medium truncate">
                  Workspace Tunisie
                </div>
              </div>
            )}
          </div>

          {isMobileDrawer && (
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F6F7FB] dark:bg-[#191A21] border border-[#E2E6F0] dark:border-[#262832] inline-flex items-center justify-center text-[#4B4E69] dark:text-[#D5D8E0] shrink-0"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Universal Quick Create Button */}
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setQuickCreateOpen(true);
          }}
          title="Création rapide"
          className={`w-full min-h-[42px] rounded-xl bg-[#6161FF] hover:bg-[#4B4BE8] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition ${
            compact ? "px-0" : "px-3"
          }`}
        >
          <Plus className="w-5 h-5 shrink-0" />
          {!compact && <span>Création rapide</span>}
        </button>

        {/* Search Trigger */}
        <button
          onClick={() => {
            setMobileMenuOpen(false);
            setCmdOpen(true);
          }}
          title="Recherche rapide (⌘K)"
          className={`w-full min-h-[40px] rounded-xl border border-[#E2E6F0] dark:border-[#23252F] bg-[#F6F7FB] dark:bg-[#090A0D] text-xs text-[#676879] dark:text-[#9699A6] flex items-center ${
            compact ? "justify-center px-0" : "justify-between px-3"
          } hover:border-[#6161FF]/50 transition`}
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-4 h-4 text-[#6161FF]" />
            {!compact && <span>Rechercher…</span>}
          </span>
          {!compact && (
            <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] font-mono text-[10px]">
              ⌘K
            </kbd>
          )}
        </button>

        {/* Grouped Navigation with Larger Distinct Icons */}
        <nav className="space-y-3.5">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!compact && (
                <div className="px-2 text-[10px] font-bold uppercase tracking-[0.07em] text-[#9699A6]">
                  {group.label}
                </div>
              )}
              {group.items.map(({ id, label, badge, accent, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    title={label}
                    onClick={() => {
                      setActiveTab(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`relative w-full py-2 rounded-xl text-[13px] flex items-center ${
                      compact ? "justify-center px-1" : "justify-between px-2"
                    } gap-2.5 transition ${
                      isActive
                        ? "bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#323338] dark:text-white font-bold"
                        : "text-[#4B4E69] dark:text-[#B5B8C6] hover:bg-[#F6F7FB] dark:hover:bg-white/[0.06] hover:text-[#323338] dark:hover:text-white font-medium"
                    }`}
                  >
                    {isActive && (
                      <span
                        style={{ backgroundColor: accent }}
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                      />
                    )}
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <span
                        style={{
                          backgroundColor: isActive ? accent : `${accent}1F`,
                          color: isActive ? "#ffffff" : accent,
                        }}
                        className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 transition"
                      >
                        <Icon className="w-[18px] h-[18px]" strokeWidth={2.1} />
                      </span>
                      {!compact && <span className="truncate">{label}</span>}
                    </span>
                    {!compact && badge && (
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          isActive
                            ? "bg-white dark:bg-[#090A0D] text-[#6161FF]"
                            : "bg-[#F6F7FB] dark:bg-[#17181E] text-[#676879] dark:text-[#9699A6]"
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

      {/* Footer: Security + Theme + User */}
      <div className="space-y-2.5 pt-4 border-t border-[#E2E6F0] dark:border-[#23252F]">
        <button
          title="Sécurité & Équipe"
          onClick={() => {
            setMobileMenuOpen(false);
            setShowSec(true);
          }}
          className={`w-full py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] hover:border-[#6161FF]/50 text-xs flex items-center ${
            compact ? "justify-center px-0" : "justify-between px-3"
          } transition`}
        >
          <span className="inline-flex items-center gap-2 font-semibold text-[#323338] dark:text-[#E2E4EC]">
            <ShieldCheck className={`w-5 h-5 ${user.totpEnabled ? "text-[#00C875]" : "text-[#FDAB3D]"}`} />
            {!compact && <span>Sécurité &amp; Équipe</span>}
          </span>
          {!compact && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                user.totpEnabled
                  ? "bg-[#00C875]/15 text-[#00995A] dark:text-[#00C875]"
                  : "bg-[#FDAB3D]/20 text-[#B86E00] dark:text-[#FDAB3D]"
              }`}
            >
              {user.totpEnabled ? "2FA ✓" : "Off"}
            </span>
          )}
        </button>

        <div className={`flex items-center ${compact ? "flex-col gap-2" : "justify-between px-1"} py-1 text-xs`}>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#6161FF] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="font-bold text-[#323338] dark:text-white truncate leading-tight">
                  {user.name}
                </div>
                <div className="text-[10px] text-[#676879] dark:text-[#9699A6] truncate">{user.role}</div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-white/10 text-[#676879] dark:text-[#B5B8C6] inline-flex items-center justify-center"
              title={dark ? "Passer en mode clair" : "Passer en mode sombre (noir)"}
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={logout}
              className="w-8 h-8 rounded-lg hover:bg-[#E2445C]/15 text-[#676879] hover:text-[#E2445C] inline-flex items-center justify-center"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );

  const mobileBottomTabs: Array<{ id: TabId; label: string; accent: string; Icon: typeof LayoutGrid }> = [
    { id: "cockpit", label: "Board", accent: "#6161FF", Icon: LayoutGrid },
    { id: "okrs", label: "OKRs", accent: "#FF642E", Icon: Target },
    { id: "crm", label: "CRM", accent: "#00C875", Icon: GraduationCap },
    { id: "billing", label: "Finance", accent: "#FDAB3D", Icon: Receipt },
    { id: "cms", label: "CNP", accent: "#0086C0", Icon: BookMarked },
    { id: "project", label: "Projet", accent: "#E2445C", Icon: FolderKanban },
  ];

  return (
    <div className="edugo-shell min-h-screen flex flex-col lg:flex-row bg-[#ECEFF8] dark:bg-[#050507] text-[#323338] dark:text-[#F4F5F8] max-w-full overflow-x-hidden lg:p-2.5 lg:gap-2.5">
      {/* Mobile Sticky Top Bar (< lg) */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2 bg-white/95 dark:bg-[#0D0E12]/95 backdrop-blur border-b border-[#E2E6F0] dark:border-[#23252F] shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] shrink-0"
            aria-label="Ouvrir le menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <EdugoLogo size={28} />
          <div className="min-w-0">
            <div className="font-display font-bold text-xs tracking-tight truncate flex items-center gap-1.5">
              <span style={{ backgroundColor: currentMeta.accent }} className="w-2 h-2 rounded-full shrink-0" />
              <span className="truncate">{currentMeta.title}</span>
            </div>
            <div className="text-[10px] text-[#676879] dark:text-[#9699A6] truncate">{currentMeta.crumb}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setQuickCreateOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#6161FF] text-white shadow-sm"
            aria-label="Création rapide"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            onClick={() => setCmdOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] text-[#4B4E69] dark:text-[#B5B8C6]"
            aria-label="Recherche globale"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              loadNotifications();
            }}
            className="relative min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] text-[#4B4E69] dark:text-[#B5B8C6]"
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
          className="lg:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-[292px] max-w-[86vw] h-full bg-white dark:bg-[#0D0E12] border-r border-[#E2E6F0] dark:border-[#23252F] flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
          >
            {renderSidebarInner(false, true)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Surface Sidebar (lg+) with Floating Edge Handle */}
      <aside
        className={`hidden lg:flex relative shrink-0 rounded-2xl border border-[#E2E6F0] dark:border-[#23252F] bg-white dark:bg-[#0D0E12] flex-col justify-between p-3.5 sticky top-2.5 h-[calc(100vh-20px)] shadow-card transition-all duration-200 ${
          sidebarCollapsed ? "w-[78px]" : "w-[264px]"
        }`}
      >
        {/* Edge Collapse Toggle — anchored cleanly on the right border, NEVER touches logo */}
        <button
          onClick={() => setSidebarCollapsed((c) => !c)}
          title={sidebarCollapsed ? "Étendre la barre latérale" : "Réduire la barre latérale"}
          className="absolute -right-3.5 top-7 z-20 w-7 h-7 rounded-full bg-white dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#2E303D] shadow-md flex items-center justify-center text-[#676879] dark:text-[#D5D8E0] hover:border-[#6161FF] hover:text-[#6161FF] transition"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
        </button>

        {renderSidebarInner(sidebarCollapsed, false)}
      </aside>

      {/* Main Content Surface Sheet */}
      <main className="flex-1 min-w-0 bg-white dark:bg-[#0D0E12] lg:rounded-2xl lg:border border-[#E2E6F0] dark:border-[#23252F] lg:shadow-card px-3 py-4 sm:px-6 sm:py-6 lg:px-7 lg:py-6 pb-28 lg:pb-8 space-y-4 sm:space-y-5 overflow-x-hidden max-w-[1640px] mx-auto w-full">
        {/* monday.com Board Header */}
        <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#E2E6F0] dark:border-[#23252F]">
          <div className="min-w-0 space-y-1">
            <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-semibold text-[#676879] dark:text-[#9699A6]">
              <span style={{ backgroundColor: currentMeta.accent }} className="w-2.5 h-2.5 rounded-full" />
              <span>{currentMeta.crumb}</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-[#323338] dark:text-white">{currentMeta.title}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#323338] dark:text-white truncate">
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
              className="relative px-3.5 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] border border-[#E2E6F0] dark:border-[#262832] hover:border-[#6161FF]/50 inline-flex items-center gap-2 font-semibold text-[#323338] dark:text-white transition"
            >
              <Bell className="w-4 h-4 text-[#6161FF]" />
              <span>Alertes</span>
              {notifs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#E2445C] text-white text-[10px] font-bold">
                  {notifs.length}
                </span>
              )}
            </button>
            <span className="px-3 py-2 rounded-xl bg-[#ECEEFF] dark:bg-[#6161FF]/20 text-[#6161FF] dark:text-[#A5A6FF] font-mono text-[11px] font-bold">
              TND · Tunisie
            </span>
          </div>
        </header>

        {/* Responsive Notification Popover */}
        {notifOpen && (
          <div onClick={() => setNotifOpen(false)} className="fixed inset-0 z-40 bg-black/30 lg:bg-transparent">
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-x-3 top-14 sm:left-auto sm:right-8 sm:top-20 sm:w-96 rounded-2xl bg-white dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#262832] shadow-elevated overflow-hidden text-xs animate-modal-pop"
            >
              <div className="px-4 py-3 border-b border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between">
                <span className="font-bold">Notifications ({notifs.length})</span>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="text-[#676879] hover:text-[#323338] dark:hover:text-white font-semibold"
                >
                  Fermer
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E6F0] dark:divide-[#23252F]">
                {notifs.length === 0 ? (
                  <div className="p-6 text-center text-[#9699A6]">Aucune alerte en attente.</div>
                ) : (
                  notifs.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        if (n.targetTab === "crm" && n.entityId) setCrmSelectedId(n.entityId);
                        setActiveTab(n.targetTab);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#F6F7FB] dark:hover:bg-white/[0.04] flex items-start gap-2.5 transition"
                    >
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          n.level === "danger"
                            ? "text-[#E2445C]"
                            : n.level === "warning"
                            ? "text-[#FDAB3D]"
                            : "text-[#00C875]"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-[#323338] dark:text-white truncate">{n.title}</div>
                        <div className="text-[11px] text-[#676879] dark:text-[#9699A6] truncate">{n.detail}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "cockpit" && <CockpitView onNavigate={setActiveTab} />}
        {activeTab === "okrs" && <OkrsView onJumpTab={(t) => setActiveTab(t)} />}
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

      {/* Mobile Bottom Navigation Bar (< lg) with Larger Icons */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0D0E12]/95 backdrop-blur border-t border-[#E2E6F0] dark:border-[#23252F] grid grid-cols-6 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.12)]">
        {mobileBottomTabs.map(({ id, label, accent, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`relative min-h-[52px] flex flex-col items-center justify-center gap-1 py-1 px-0.5 rounded-xl text-[10px] font-bold transition ${
                isActive
                  ? "text-[#323338] dark:text-white bg-[#ECEEFF] dark:bg-[#6161FF]/20"
                  : "text-[#676879] dark:text-[#9699A6]"
              }`}
            >
              {isActive && (
                <span
                  style={{ backgroundColor: accent }}
                  className="absolute top-0 inset-x-3 h-0.5 rounded-b-full"
                />
              )}
              <Icon className="w-5 h-5" strokeWidth={2.1} style={{ color: isActive ? accent : undefined }} />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Universal Quick-Create Popup / Bottom Sheet */}
      {quickCreateOpen && (
        <div
          onClick={() => setQuickCreateOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111217] border border-[#E2E6F0] dark:border-[#262832] shadow-2xl overflow-hidden animate-modal-pop"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1.5 rounded-full bg-[#C3C6D4] dark:bg-[#2E303D]" />
            </div>
            <div className="px-5 py-3.5 border-b border-[#E2E6F0] dark:border-[#23252F] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6161FF]">Action rapide</div>
                <h2 className="font-display text-base font-extrabold text-[#323338] dark:text-white">
                  Créer ou ouvrir un espace
                </h2>
              </div>
              <button
                onClick={() => setQuickCreateOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#F6F7FB] dark:bg-[#191A21] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 gap-2 text-xs">
              {[
                {
                  tab: "okrs" as TabId,
                  title: "Fixer un Objectif Business / OKR",
                  desc: "Cible CA mensuel ou trimestriel & écoles à signer (Sync Live)",
                  accent: "#FF642E",
                  Icon: Target,
                },
                {
                  tab: "crm" as TabId,
                  title: "Prospecter / Ajouter une école",
                  desc: "Ouvrir le CRM B2B (660 établissements)",
                  accent: "#00C875",
                  Icon: GraduationCap,
                },
                {
                  tab: "agenda" as TabId,
                  title: "Planifier un RDV ou une Visite",
                  desc: "Agenda chronologique & Google Calendar",
                  accent: "#A25DDC",
                  Icon: CalendarRange,
                },
                {
                  tab: "billing" as TabId,
                  title: "Créer un Devis / Facture A4",
                  desc: "Builder TND conforme Loi de Finances Tunisie",
                  accent: "#FDAB3D",
                  Icon: Receipt,
                },
                {
                  tab: "cms" as TabId,
                  title: "Créer un Mini-Projet Cours CNP",
                  desc: "Suivi chapitres (subitems), dépendances & Gantt",
                  accent: "#0086C0",
                  Icon: BookMarked,
                },
                {
                  tab: "project" as TabId,
                  title: "Ajouter une Tâche Roadmap",
                  desc: "Kanban, frise Gantt & graphe de dépendances",
                  accent: "#E2445C",
                  Icon: FolderKanban,
                },
              ].map((item) => (
                <button
                  key={item.tab}
                  onClick={() => {
                    setActiveTab(item.tab);
                    setQuickCreateOpen(false);
                  }}
                  className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#17181E] hover:border-[#6161FF] border border-[#E2E6F0] dark:border-[#262832] flex items-center gap-3 text-left transition"
                >
                  <span
                    style={{ backgroundColor: `${item.accent}20`, color: item.accent }}
                    className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0"
                  >
                    <item.Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-[#323338] dark:text-white">{item.title}</div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6] truncate">{item.desc}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9699A6] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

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
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111217] border border-[#E2E6F0] dark:border-[#262832] shadow-elevated overflow-hidden animate-modal-pop"
          >
            <div className="px-4 py-3 border-b border-[#E2E6F0] dark:border-[#23252F] flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[#6161FF]" />
              <input
                autoFocus
                value={cmdQ}
                onChange={(e) => setCmdQ(e.target.value)}
                placeholder="Rechercher une école, facture, RDV ou tâche…"
                className="flex-1 bg-transparent text-sm focus:outline-none focus:shadow-none"
              />
              <kbd className="text-[10px] font-mono text-[#9699A6] px-1.5 py-0.5 rounded border border-[#E2E6F0] dark:border-[#262832]">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E6F0] dark:divide-[#23252F] text-xs">
              {cmdResults.schools.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setCrmSelectedId(s.id);
                    setActiveTab("crm");
                    setCmdOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F6F7FB] dark:hover:bg-white/[0.04] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{s.nom}</div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6] truncate">
                      {s.gouvernorat} · {s.delegation} · {s.vague}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#F6F7FB] dark:bg-[#191A21] text-[#676879] shrink-0">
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F6F7FB] dark:hover:bg-white/[0.04] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {inv.numero} — {inv.clientNom}
                    </div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6] font-mono">
                      {inv.type} · {inv.statut} · {(inv.netAPayerMillimes / 1000).toFixed(3)} TND
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#FDAB3D]/15 text-[#B86E00] shrink-0">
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F6F7FB] dark:hover:bg-white/[0.04] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{ap.titre}</div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6]">
                      {ap.school.nom} · {new Date(ap.dateDebut).toLocaleDateString("fr-FR")}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#A25DDC]/15 text-[#A25DDC] shrink-0">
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
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F6F7FB] dark:hover:bg-white/[0.04] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{t.titre}</div>
                    <div className="text-[11px] text-[#676879] dark:text-[#9699A6]">
                      {t.epic} · {t.priorite} · {t.statut}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-[#E2445C]/15 text-[#E2445C] shrink-0">
                    PROJET
                  </span>
                </button>
              ))}
              {cmdQ &&
                cmdResults.schools.length === 0 &&
                cmdResults.invoices.length === 0 &&
                cmdResults.appointments.length === 0 &&
                cmdResults.tasks.length === 0 && (
                  <div className="p-5 text-center text-[#9699A6]">Aucun résultat trouvé.</div>
                )}
              {!cmdQ && (
                <div className="p-3.5 text-[#9699A6] text-[11px]">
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
