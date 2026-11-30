"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Plus,
  Download,
  Lock,
  CheckCircle2,
  ArrowRight,
  Settings,
  Trash2,
  RotateCcw,
  Eye,
  Package,
  Search,
  X,
} from "lucide-react";
import { formatTndClient } from "@/lib/constants";
import type { SchoolItem } from "./CrmView";
import InvoicePreviewA4 from "./InvoicePreviewA4";

interface InvoiceItemRecord {
  id?: string;
  designation: string;
  quantite: number;
  prixUnitaireMillimes: number;
  remisePct: number;
  tauxTva: number;
}

interface InvoiceRecord {
  id: string;
  numero: string;
  type: "DEVIS" | "BC" | "FACTURE" | "AVOIR";
  statut: string;
  locked: boolean;
  clientNom: string;
  clientMf: string;
  clientAdresse: string;
  clientEmail: string;
  dateEmission: string;
  dateEcheance: string | null;
  sourceNumero: string | null;
  exonerationTva: boolean;
  attestationSuspensionNum: string;
  attestationSuspensionDate: string;
  totalHtMillimes: number;
  totalTvaMillimes: number;
  timbreFiscalMillimes: number;
  totalTtcMillimes: number;
  netAPayerMillimes: number;
  rsTaux: number;
  rsMontantMillimes: number;
  rsCertificatTejNum: string;
  montantPayeMillimes: number;
  modePaiement: string;
  referencePaiement: string;
  notes: string;
  items: InvoiceItemRecord[];
}

interface CompanySettings {
  raisonSociale: string;
  matriculeFiscal: string;
  codeTva: string;
  rne: string;
  adresse: string;
  telephone: string;
  email: string;
  siteWeb: string;
  banque: string;
  ribIban: string;
  tvaDefaut: number;
  tvaFormation: number;
  timbreFiscalMillimes: number;
  rsSeuilMillimes: number;
  rsTauxDefaut: number;
  exerciceActif: number;
  logoDataUrl?: string;
}

interface CatalogPkg {
  id: string;
  code: string;
  nom: string;
  categorie: string;
  description: string;
  unite: string;
  prixUnitaireMillimes: number;
  tauxTva: number;
  vagueCible: string;
  actif: boolean;
}

const PKG_CAT_LABELS: Record<string, string> = {
  PACK_PILOTE: "Pack Pilote",
  LICENCE_B2B: "Licence École B2B",
  B2B2C_0DT: "Modèle 0 DT (B2B2C)",
  SERVICE_ONBOARDING: "Service / Onboarding",
  OPTION: "Option / Add-on",
};

export default function BillingView({
  prefillSchool,
  onClearPrefill,
}: {
  prefillSchool?: SchoolItem | null;
  onClearPrefill: () => void;
}) {
  const [subTab, setSubTab] = useState<"docs" | "packages">("docs");
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [packages, setPackages] = useState<CatalogPkg[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [typeFilter, setTypeFilter] = useState("");

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [previewInv, setPreviewInv] = useState<InvoiceRecord | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [rsEditInv, setRsEditInv] = useState<InvoiceRecord | null>(null);
  const [tejInput, setTejInput] = useState("");
  const [refPayInput, setRefPayInput] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // New Package Modal
  const [showNewPkg, setShowNewPkg] = useState(false);
  const [pCode, setPCode] = useState("");
  const [pNom, setPNom] = useState("");
  const [pCat, setPCat] = useState("LICENCE_B2B");
  const [pUnite, setPUnite] = useState("Forfait / an");
  const [pPrixDt, setPPrixDt] = useState(2500);
  const [pTva, setPTva] = useState(19);
  const [pVague, setPVague] = useState("V1");
  const [pDesc, setPDesc] = useState("");

  // Split-Screen Document Builder State
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolMatches, setSchoolMatches] = useState<SchoolItem[]>([]);
  const [docType, setDocType] = useState<"DEVIS" | "BC" | "FACTURE">("DEVIS");
  const [clientNom, setClientNom] = useState("");
  const [clientMf, setClientMf] = useState("");
  const [clientAdresse, setClientAdresse] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [exonerationTva, setExonerationTva] = useState(false);
  const [attNum, setAttNum] = useState("");
  const [attDate, setAttDate] = useState("");
  const [rsTaux, setRsTaux] = useState(1.5);
  const [modePaiement, setModePaiement] = useState("Virement bancaire");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([
    {
      designation: "Pack Pilote Examens (9ème année & 4ème Bac)",
      quantite: 1,
      prixUnitaireDinars: 3500,
      remisePct: 0,
      tauxTva: 19,
    },
  ]);

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  const loadData = useCallback(async () => {
    const [invRes, pkgRes] = await Promise.all([
      fetch(`/api/invoices${typeFilter ? `?type=${typeFilter}` : ""}`),
      fetch("/api/packages"),
    ]);
    if (invRes.ok) {
      const d = await invRes.json();
      setInvoices(d.items || []);
      if (d.settings) setSettings(d.settings);
    }
    if (pkgRes.ok) {
      const p = await pkgRes.json();
      setPackages(p.items || []);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!showCreate || !schoolSearch.trim()) {
      setSchoolMatches([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/schools?q=${encodeURIComponent(schoolSearch)}&limit=6`);
      if (res.ok) {
        const d = await res.json();
        setSchoolMatches(d.items || []);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [showCreate, schoolSearch]);

  function applySchoolToBuilder(s: SchoolItem) {
    setSchoolId(s.id);
    setClientNom(s.nom);
    setClientMf(s.matriculeFiscalClient || "");
    setClientAdresse(s.adresse !== "Non communiqué" ? s.adresse : `${s.delegation}, ${s.gouvernorat}`);
    setClientEmail(s.email !== "Non communiqué" ? s.email : "");
    setSchoolSearch("");
    setSchoolMatches([]);
  }

  useEffect(() => {
    if (prefillSchool) {
      applySchoolToBuilder(prefillSchool);
      setLines([
        {
          designation:
            prefillSchool.offreCible === "PILOTE"
              ? "Pack Pilote EDUGO — Classes d'examens 9ème & 4ème Bac"
              : `Licence École EDUGO (${prefillSchool.nbElevesNum} élèves — Programme CNP)`,
          quantite: prefillSchool.offreCible === "PILOTE" ? 1 : prefillSchool.nbElevesNum,
          prixUnitaireDinars: prefillSchool.offreCible === "PILOTE" ? 3500 : 45,
          remisePct: 0,
          tauxTva: settings?.tvaDefaut ?? 19,
        },
      ]);
      setSubTab("docs");
      setShowCreate(true);
      onClearPrefill();
    }
  }, [prefillSchool, onClearPrefill, settings?.tvaDefaut]);

  function insertPackageLine(pkg: CatalogPkg, replaceFirstIfEmpty = false) {
    const newLine = {
      designation: `${pkg.nom} (${pkg.code})`,
      quantite: pkg.unite.toLowerCase().includes("élève") ? 250 : 1,
      prixUnitaireDinars: pkg.prixUnitaireMillimes / 1000,
      remisePct: 0,
      tauxTva: pkg.tauxTva,
    };
    setLines((prev) => {
      if (replaceFirstIfEmpty || (prev.length === 1 && !prev[0].designation.trim())) {
        return [newLine];
      }
      return [...prev, newLine];
    });
  }

  async function createDoc(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: docType,
        schoolId,
        clientNom,
        clientMf,
        clientAdresse,
        clientEmail,
        exonerationTva,
        attestationSuspensionNum: attNum,
        attestationSuspensionDate: attDate,
        applyTimbre: docType === "FACTURE",
        rsTaux: docType === "FACTURE" ? rsTaux : 0,
        modePaiement,
        notes,
        items: lines.map((l) => ({
          designation: l.designation,
          quantite: Number(l.quantite),
          prixUnitaireMillimes: Math.round(Number(l.prixUnitaireDinars) * 1000),
          remisePct: Number(l.remisePct),
          tauxTva: Number(l.tauxTva),
        })),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Erreur création document");
      return;
    }
    setShowCreate(false);
    notify(`Document ${d.numero} créé !`);
    loadData();
  }

  async function createPackage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: pCode,
        nom: pNom,
        categorie: pCat,
        description: pDesc,
        unite: pUnite,
        prixUnitaireMillimes: Math.round(Number(pPrixDt) * 1000),
        tauxTva: Number(pTva),
        vagueCible: pVague,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(d.error || "Erreur création package");
      return;
    }
    setShowNewPkg(false);
    setPCode("");
    setPNom("");
    setPDesc("");
    notify(`Package ${d.code} ajouté au catalogue !`);
    loadData();
  }

  async function deletePackage(id: string) {
    await fetch(`/api/packages?id=${id}`, { method: "DELETE" });
    notify("Package supprimé.");
    loadData();
  }

  async function runAction(id: string, action: string) {
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const d = await res.json();
      notify(`Opération réussie (${d.numero}) !`);
      setPreviewInv(null);
      loadData();
    }
  }

  async function deleteDraft(id: string) {
    const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Brouillon supprimé.");
      loadData();
    }
  }

  async function saveFiscalSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setShowSettings(false);
      notify("Paramètres Loi de Finances & Logo sauvegardés !");
      loadData();
    }
  }

  const totalFactureTtc = invoices
    .filter((i) => i.type === "FACTURE" && i.statut !== "ANNULEE" && i.statut !== "BROUILLON")
    .reduce((a, b) => a + b.netAPayerMillimes, 0);
  const totalPaye = invoices
    .filter((i) => i.type === "FACTURE" && i.statut !== "ANNULEE")
    .reduce((a, b) => a + b.montantPayeMillimes, 0);
  const totalDevis = invoices
    .filter((i) => i.type === "DEVIS" && i.statut !== "ANNULEE")
    .reduce((a, b) => a + b.totalTtcMillimes, 0);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Top Sub-Navigation: Documents vs Commercial Offers & Packages */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 bg-white dark:bg-slate-900 text-xs">
          <button
            onClick={() => setSubTab("docs")}
            className={`px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 transition ${
              subTab === "docs" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Devis, BC &amp; Factures ({invoices.length})
          </button>
          <button
            onClick={() => setSubTab("packages")}
            className={`px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 transition ${
              subTab === "packages" ? "bg-blue-600 text-white" : "text-slate-500"
            }`}
          >
            <Package className="w-3.5 h-3.5" /> Catalogue Offres &amp; Packages ({packages.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === "packages" ? (
            <button
              onClick={() => setShowNewPkg(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Créer une Offre / Package
            </button>
          ) : (
            <>
              <button
                onClick={() => setShowCreate(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Créer avec Preview A4
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Settings className="w-3.5 h-3.5" /> Paramètres &amp; Logo
              </button>
            </>
          )}
        </div>
      </div>

      {/* ==================== TAB 1: DEVIS, BC & FACTURES ==================== */}
      {subTab === "docs" && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">CA Facturé Validé (TTC)</div>
              <div className="text-xl font-bold font-mono mt-1">{formatTndClient(totalFactureTtc)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Montant Encaissé</div>
              <div className="text-xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
                {formatTndClient(totalPaye)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Devis Commerciaux en cours</div>
              <div className="text-xl font-bold font-mono mt-1 text-blue-600 dark:text-blue-400">
                {formatTndClient(totalDevis)}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
              <div className="text-[11px] text-slate-500">
                TVA {settings?.tvaDefaut ?? 19}% · Timbre {formatTndClient(settings?.timbreFiscalMillimes ?? 1000)} · RS{" "}
                {settings?.rsTauxDefaut ?? 1.5}%
              </div>
              <a
                href="/api/invoices/export"
                className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" /> Journal des Ventes (CSV)
              </a>
            </div>
          </div>

          {/* Type filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "", label: "Tous les documents" },
              { id: "DEVIS", label: "Devis" },
              { id: "BC", label: "Bons de Commande (BC)" },
              { id: "FACTURE", label: "Factures" },
              { id: "AVOIR", label: "Avoirs" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTypeFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  typeFilter === f.id
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-transparent"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Documents Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3">Numéro</th>
                    <th className="py-3 px-3">Client / Établissement</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3 text-right">Total HT</th>
                    <th className="py-3 px-3 text-right">Net à Payer (TND)</th>
                    <th className="py-3 px-3">Statut</th>
                    <th className="py-3 px-3 text-right">Preview, Actions &amp; PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold flex items-center gap-1.5">
                          {inv.locked && <Lock className="w-3 h-3 text-emerald-500" />}
                          {inv.numero}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {inv.type} {inv.sourceNumero ? `← ${inv.sourceNumero}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{inv.clientNom}</div>
                        <div className="text-[11px] font-mono text-slate-400">MF : {inv.clientMf || "—"}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-500">
                        {new Date(inv.dateEmission).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">{formatTndClient(inv.totalHtMillimes)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {formatTndClient(inv.netAPayerMillimes)}
                        {inv.rsMontantMillimes > 0 && (
                          <div className="text-[10px] text-amber-600">
                            RS ({inv.rsTaux}%) : {formatTndClient(inv.rsMontantMillimes)}{" "}
                            {inv.rsCertificatTejNum ? `· Tej #${inv.rsCertificatTejNum}` : ""}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            inv.statut === "PAYEE"
                              ? "bg-emerald-500/15 text-emerald-600"
                              : inv.statut === "EMISE"
                              ? "bg-blue-500/15 text-blue-600"
                              : inv.statut === "ANNULEE"
                              ? "bg-rose-500/15 text-rose-600"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {inv.statut}
                        </span>
                        {inv.type === "FACTURE" &&
                          inv.statut !== "PAYEE" &&
                          inv.statut !== "ANNULEE" &&
                          inv.dateEcheance &&
                          new Date(inv.dateEcheance) < new Date() && (
                            <div className="text-[10px] font-bold text-rose-600 mt-0.5">⚠️ Impayée échue</div>
                          )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                        <button
                          onClick={() => setPreviewInv(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold hover:opacity-90"
                          title="Aperçu A4 instantané sans PDF"
                        >
                          <Eye className="w-3 h-3" /> Preview
                        </button>
                        <a
                          href={`/api/invoices/${inv.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                        >
                          <Download className="w-3 h-3" /> PDF
                        </a>
                        {(inv.type === "FACTURE" || inv.type === "AVOIR") && (
                          <a
                            href={`/api/invoices/${inv.id}/teif`}
                            className="inline-flex items-center px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-semibold"
                          >
                            TEIF
                          </a>
                        )}
                        {inv.type === "FACTURE" && inv.rsMontantMillimes > 0 && (
                          <button
                            onClick={() => {
                              setRsEditInv(inv);
                              setTejInput(inv.rsCertificatTejNum || "");
                              setRefPayInput(inv.referencePaiement || "");
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-700 font-semibold text-[10px]"
                          >
                            Tej
                          </button>
                        )}
                        {inv.type === "DEVIS" && (
                          <button
                            onClick={() => runAction(inv.id, "CONVERT_TO_BC")}
                            className="px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 hover:bg-indigo-600 hover:text-white font-semibold inline-flex items-center gap-0.5"
                          >
                            <ArrowRight className="w-3 h-3" /> BC
                          </button>
                        )}
                        {(inv.type === "DEVIS" || inv.type === "BC") && (
                          <button
                            onClick={() => runAction(inv.id, "CONVERT_TO_FACTURE")}
                            className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-600 hover:text-white font-semibold"
                          >
                            Facture
                          </button>
                        )}
                        {!inv.locked && inv.type === "FACTURE" && (
                          <button
                            onClick={() => runAction(inv.id, "VALIDATE")}
                            className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Valider
                          </button>
                        )}
                        {inv.type === "FACTURE" && inv.statut !== "PAYEE" && inv.statut !== "ANNULEE" && (
                          <button
                            onClick={() => runAction(inv.id, "MARK_PAID")}
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 hover:bg-emerald-600 hover:text-white font-semibold"
                          >
                            Payée
                          </button>
                        )}
                        {inv.locked && inv.type === "FACTURE" && inv.statut !== "ANNULEE" && (
                          <button
                            onClick={() => runAction(inv.id, "CREATE_AVOIR")}
                            className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-600 hover:text-white font-semibold inline-flex items-center gap-0.5"
                          >
                            <RotateCcw className="w-3 h-3" /> Avoir
                          </button>
                        )}
                        {!inv.locked && (
                          <button
                            onClick={() => deleteDraft(inv.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ==================== TAB 2: CATALOGUE OFFRES & PACKAGES ==================== */}
      {subTab === "packages" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4 hover:border-blue-500 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    {pkg.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {PKG_CAT_LABELS[pkg.categorie] || pkg.categorie} · {pkg.vagueCible}
                    </span>
                    <button onClick={() => deletePackage(pkg.id)} className="text-slate-400 hover:text-rose-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-bold text-sm">{pkg.nom}</h3>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {formatTndClient(pkg.prixUnitaireMillimes)}
                  </span>
                  <span className="text-xs text-slate-500">
                    HT / {pkg.unite} · TVA {pkg.tauxTva}%
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{pkg.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                <button
                  onClick={() => {
                    setDocType("DEVIS");
                    insertPackageLine(pkg, true);
                    setSubTab("docs");
                    setShowCreate(true);
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
                >
                  + Créer un Devis avec ce pack
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== MODAL 1: INSTANT A4 PREVIEW FOR EXISTING DOC ==================== */}
      {previewInv && (
        <div
          onClick={() => setPreviewInv(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto custom-scroll space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl border border-slate-700 text-xs">
              <div className="font-bold flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-400" /> Mode Preview A4 — {previewInv.numero}
              </div>
              <div className="flex items-center gap-2">
                {previewInv.type === "DEVIS" && (
                  <button
                    onClick={() => runAction(previewInv.id, "CONVERT_TO_BC")}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold"
                  >
                    → Convertir en BC
                  </button>
                )}
                {(previewInv.type === "DEVIS" || previewInv.type === "BC") && (
                  <button
                    onClick={() => runAction(previewInv.id, "CONVERT_TO_FACTURE")}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold"
                  >
                    → Générer Facture
                  </button>
                )}
                <a
                  href={`/api/invoices/${previewInv.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Télécharger PDF
                </a>
                <button onClick={() => setPreviewInv(null)} className="p-1 hover:bg-slate-800 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <InvoicePreviewA4
              numero={previewInv.numero}
              type={previewInv.type}
              statut={previewInv.statut}
              dateEmission={previewInv.dateEmission}
              sourceNumero={previewInv.sourceNumero}
              clientNom={previewInv.clientNom}
              clientMf={previewInv.clientMf}
              clientAdresse={previewInv.clientAdresse}
              clientEmail={previewInv.clientEmail}
              exonerationTva={previewInv.exonerationTva}
              attestationSuspensionNum={previewInv.attestationSuspensionNum}
              attestationSuspensionDate={previewInv.attestationSuspensionDate}
              timbreFiscalMillimes={previewInv.timbreFiscalMillimes}
              rsTaux={previewInv.rsTaux}
              rsSeuilMillimes={settings?.rsSeuilMillimes}
              modePaiement={previewInv.modePaiement}
              notes={previewInv.notes}
              items={previewInv.items}
              company={settings}
            />
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: SPLIT-SCREEN BUILDER + LIVE A4 PREVIEW ==================== */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3">
          <form
            onSubmit={createDoc}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-[1380px] h-[92vh] flex flex-col shadow-2xl overflow-hidden text-xs"
          >
            {/* Top Bar */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold">
                  Éditeur Devis / BC / Facture avec Aperçu A4 en Direct
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                  Loi de Finances Tunisie · Preview Live
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Enregistrer le document
                </button>
              </div>
            </div>

            {/* Split Body: Left = Editor | Right = Live A4 Preview */}
            <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 overflow-hidden">
              {/* LEFT: FORM + SCHOOL PICKER + CATALOG PACKAGES */}
              <div className="xl:col-span-6 p-5 overflow-y-auto custom-scroll space-y-4 border-r border-slate-200 dark:border-slate-800">
                {error && <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 font-semibold">{error}</div>}

                {/* Quick Pick from 660 Schools */}
                <div className="space-y-1.5">
                  <label className="text-slate-500 font-semibold block">
                    Auto-remplir depuis vos 660 écoles CRM (optionnel)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      value={schoolSearch}
                      onChange={(e) => setSchoolSearch(e.target.value)}
                      placeholder="Rechercher AMED, Bouebdelli, Sfax..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  {schoolMatches.length > 0 && (
                    <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950">
                      {schoolMatches.map((s) => (
                        <button
                          type="button"
                          key={s.id}
                          onClick={() => applySchoolToBuilder(s)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-800 flex justify-between"
                        >
                          <span className="font-semibold truncate">{s.nom}</span>
                          <span className="text-slate-400 ml-2 shrink-0">{s.gouvernorat}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-slate-500 block mb-1">Type</label>
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as "DEVIS" | "BC" | "FACTURE")}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                    >
                      <option value="DEVIS">Devis Commercial</option>
                      <option value="BC">Bon de Commande (BC)</option>
                      <option value="FACTURE">Facture (Timbre + RS)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-slate-500 block mb-1">Client / Établissement *</label>
                    <input
                      required
                      value={clientNom}
                      onChange={(e) => setClientNom(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">MF Client</label>
                    <input
                      placeholder="1234567/A/M/000"
                      value={clientMf}
                      onChange={(e) => setClientMf(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Adresse</label>
                    <input
                      value={clientAdresse}
                      onChange={(e) => setClientAdresse(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">Mode paiement</label>
                    <select
                      value={modePaiement}
                      onChange={(e) => setModePaiement(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    >
                      <option>Virement bancaire</option>
                      <option>Chèque bancaire</option>
                      <option>Traite / Lettre de change</option>
                      <option>Flouci / D17 / Konnect</option>
                    </select>
                  </div>
                </div>

                {/* 1-Click Catalogue Package Inserter */}
                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800 space-y-2">
                  <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Insérer un Package du Catalogue en 1 clic :
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {packages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => insertPackageLine(pkg)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 hover:border-blue-500 text-[11px] font-semibold transition"
                      >
                        + {pkg.code} ({formatTndClient(pkg.prixUnitaireMillimes)})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line Items */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Lignes du document (en TND HT)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setLines([
                          ...lines,
                          { designation: "", quantite: 1, prixUnitaireDinars: 500, remisePct: 0, tauxTva: 19 },
                        ])
                      }
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      + Ligne libre
                    </button>
                  </div>
                  {lines.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        required
                        placeholder="Désignation"
                        value={l.designation}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].designation = e.target.value;
                          setLines(next);
                        }}
                        className="col-span-5 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        type="number"
                        min="1"
                        value={l.quantite}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].quantite = Number(e.target.value);
                          setLines(next);
                        }}
                        className="col-span-1 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-center"
                        title="Qté"
                      />
                      <input
                        type="number"
                        step="0.001"
                        value={l.prixUnitaireDinars}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].prixUnitaireDinars = Number(e.target.value);
                          setLines(next);
                        }}
                        className="col-span-2 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                        title="P.U. HT (TND)"
                      />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={l.remisePct}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].remisePct = Number(e.target.value);
                          setLines(next);
                        }}
                        className="col-span-1 px-1 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-center"
                        title="Remise %"
                      />
                      <select
                        value={l.tauxTva}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx].tauxTva = Number(e.target.value);
                          setLines(next);
                        }}
                        className="col-span-2 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                      >
                        <option value={19}>19%</option>
                        <option value={7}>7%</option>
                        <option value={0}>0%</option>
                      </select>
                      <button
                        type="button"
                        disabled={lines.length === 1}
                        onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                        className="col-span-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5 mx-auto" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Fiscal Options & Notes */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exonerationTva}
                        onChange={(e) => setExonerationTva(e.target.checked)}
                      />
                      Suspension / exonération de TVA
                    </label>
                    {docType === "FACTURE" && (
                      <label className="inline-flex items-center gap-1.5">
                        <span>RS (%) :</span>
                        <input
                          type="number"
                          step="0.5"
                          value={rsTaux}
                          onChange={(e) => setRsTaux(Number(e.target.value))}
                          className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </label>
                    )}
                  </div>
                  {exonerationTva && (
                    <div className="grid grid-cols-2 gap-2">
                      <input placeholder="N° Attestation suspension" value={attNum} onChange={(e) => setAttNum(e.target.value)} className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
                      <input placeholder="Date attestation" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
                    </div>
                  )}
                  <input
                    placeholder="Notes / conditions commerciales (affichées sur l'aperçu et le PDF)..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              {/* RIGHT: REAL-TIME WYSIWYG A4 PREVIEW */}
              <div className="xl:col-span-6 p-5 bg-slate-100 dark:bg-slate-950 overflow-y-auto custom-scroll">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center justify-between">
                  <span>👁️ Aperçu A4 en direct (sans génération PDF)</span>
                  <span className="font-mono text-emerald-600">Temps réel</span>
                </div>
                <InvoicePreviewA4
                  numero={`${docType === "DEVIS" ? "DEV" : docType === "BC" ? "BC" : "FAC"}-${settings?.exerciceActif || 2026}-XXXX`}
                  type={docType}
                  statut="APERÇU BROUILLON"
                  clientNom={clientNom}
                  clientMf={clientMf}
                  clientAdresse={clientAdresse}
                  clientEmail={clientEmail}
                  exonerationTva={exonerationTva}
                  attestationSuspensionNum={attNum}
                  attestationSuspensionDate={attDate}
                  timbreFiscalMillimes={settings?.timbreFiscalMillimes ?? 1000}
                  rsTaux={docType === "FACTURE" ? rsTaux : 0}
                  rsSeuilMillimes={settings?.rsSeuilMillimes ?? 1000000}
                  modePaiement={modePaiement}
                  notes={notes}
                  items={lines.map((l) => ({
                    designation: l.designation,
                    quantite: Number(l.quantite) || 0,
                    prixUnitaireMillimes: Math.round((Number(l.prixUnitaireDinars) || 0) * 1000),
                    remisePct: Number(l.remisePct) || 0,
                    tauxTva: Number(l.tauxTva) || 0,
                  }))}
                  company={settings}
                />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 3: CREATE NEW COMMERCIAL PACKAGE ==================== */}
      {showNewPkg && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={createPackage}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold">Nouvelle Offre / Package Commercial</h2>
              <button type="button" onClick={() => setShowNewPkg(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="Code (ex: PKG-BAC)" value={pCode} onChange={(e) => setPCode(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono uppercase" />
              <input required placeholder="Nom de l'offre / package *" value={pNom} onChange={(e) => setPNom(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={pCat} onChange={(e) => setPCat(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="PACK_PILOTE">Pack Pilote</option>
                <option value="LICENCE_B2B">Licence École B2B</option>
                <option value="B2B2C_0DT">Modèle 0 DT (B2B2C)</option>
                <option value="SERVICE_ONBOARDING">Service / Onboarding</option>
                <option value="OPTION">Option / Add-on</option>
              </select>
              <input value={pUnite} onChange={(e) => setPUnite(e.target.value)} placeholder="Unité (Forfait / an, Élève / an)" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <div>
                <label className="text-slate-500 block mb-1">Prix Unitaire HT (TND)</label>
                <input type="number" step="0.001" required value={pPrixDt} onChange={(e) => setPPrixDt(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-500 block mb-1">TVA (%)</label>
                  <select value={pTva} onChange={(e) => setPTva(Number(e.target.value))} className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono">
                    <option value={19}>19%</option>
                    <option value={7}>7%</option>
                    <option value={0}>0%</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Vague</label>
                  <select value={pVague} onChange={(e) => setPVague(e.target.value)} className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent">
                    <option value="V1">V1</option>
                    <option value="V2">V2</option>
                    <option value="V3">V3</option>
                  </select>
                </div>
              </div>
            </div>
            <textarea rows={3} placeholder="Description commerciale & arguments..." value={pDesc} onChange={(e) => setPDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewPkg(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Enregistrer le Package</button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 4: FISCAL SETTINGS & LOGO ==================== */}
      {showSettings && settings && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveFiscalSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold">Paramètres Fiscaux &amp; Logo — Loi de Finances Tunisie</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">Raison sociale</label>
                <input value={settings.raisonSociale} onChange={(e) => setSettings({ ...settings, raisonSociale: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Matricule Fiscal</label>
                <input value={settings.matriculeFiscal} onChange={(e) => setSettings({ ...settings, matriculeFiscal: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">RNE</label>
                <input value={settings.rne} onChange={(e) => setSettings({ ...settings, rne: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">RIB / IBAN</label>
                <input value={settings.ribIban} onChange={(e) => setSettings({ ...settings, ribIban: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">TVA Défaut (%)</label>
                <input type="number" value={settings.tvaDefaut} onChange={(e) => setSettings({ ...settings, tvaDefaut: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Droit de Timbre (millimes)</label>
                <input type="number" value={settings.timbreFiscalMillimes} onChange={(e) => setSettings({ ...settings, timbreFiscalMillimes: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Taux RS défaut (%)</label>
                <input type="number" step="0.5" value={settings.rsTauxDefaut} onChange={(e) => setSettings({ ...settings, rsTauxDefaut: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Exercice fiscal</label>
                <input type="number" value={settings.exerciceActif} onChange={(e) => setSettings({ ...settings, exerciceActif: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div className="col-span-2">
                <label className="text-slate-500 block mb-1">Logo EDUGO (PNG/JPG sur Preview A4 et PDF)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setSettings({ ...settings, logoDataUrl: String(reader.result || "") });
                      reader.readAsDataURL(file);
                    }}
                  />
                  {settings.logoDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={settings.logoDataUrl} alt="Logo" className="h-9 rounded border border-slate-200" />
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSettings(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Enregistrer</button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 5: TEJ CERTIFICATE ==================== */}
      {rsEditInv && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold">Certificat Retenue à la Source (Tej) — {rsEditInv.numero}</h3>
            <p className="text-slate-500">
              RS calculée ({rsEditInv.rsTaux}%) : <strong>{formatTndClient(rsEditInv.rsMontantMillimes)}</strong>
            </p>
            <input value={tejInput} onChange={(e) => setTejInput(e.target.value)} placeholder="N° Certificat Tej reçu" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
            <input value={refPayInput} onChange={(e) => setRefPayInput(e.target.value)} placeholder="Référence virement / chèque" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setRsEditInv(null)} className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700">Annuler</button>
              <button
                onClick={async () => {
                  await fetch(`/api/invoices/${rsEditInv.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "UPDATE_PAYMENT",
                      rsCertificatTejNum: tejInput,
                      referencePaiement: refPayInput,
                    }),
                  });
                  setRsEditInv(null);
                  notify("Certificat Tej & référence enregistrés !");
                  loadData();
                }}
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-semibold"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
