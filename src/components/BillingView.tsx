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
} from "lucide-react";
import { formatTndClient } from "@/lib/constants";
import type { SchoolItem } from "./CrmView";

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

export default function BillingView({
  prefillSchool,
  onClearPrefill,
}: {
  prefillSchool?: SchoolItem | null;
  onClearPrefill: () => void;
}) {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [rsEditInv, setRsEditInv] = useState<InvoiceRecord | null>(null);
  const [tejInput, setTejInput] = useState("");
  const [refPayInput, setRefPayInput] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Form state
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
      designation: "Abonnement annuel SaaS LMS EDUGO — Contenu CNP Interactif (7e–Bac)",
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
    const res = await fetch(`/api/invoices${typeFilter ? `?type=${typeFilter}` : ""}`);
    if (res.ok) {
      const d = await res.json();
      setInvoices(d.items || []);
      if (d.settings) setSettings(d.settings);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (prefillSchool) {
      setSchoolId(prefillSchool.id);
      setClientNom(prefillSchool.nom);
      setClientMf(prefillSchool.matriculeFiscalClient || "");
      setClientAdresse(prefillSchool.adresse !== "Non communiqué" ? prefillSchool.adresse : prefillSchool.gouvernorat);
      setClientEmail(prefillSchool.email !== "Non communiqué" ? prefillSchool.email : "");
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
      setShowCreate(true);
      onClearPrefill();
    }
  }, [prefillSchool, onClearPrefill, settings?.tvaDefaut]);

  // Live preview calculations (in millimes)
  const previewHt = lines.reduce(
    (acc, l) => acc + Math.round(l.quantite * l.prixUnitaireDinars * 1000 * (1 - l.remisePct / 100)),
    0
  );
  const previewTva = exonerationTva
    ? 0
    : lines.reduce((acc, l) => {
        const ht = Math.round(l.quantite * l.prixUnitaireDinars * 1000 * (1 - l.remisePct / 100));
        return acc + Math.round((ht * l.tauxTva) / 100);
      }, 0);
  const previewTimbre = docType === "FACTURE" ? (settings?.timbreFiscalMillimes ?? 1000) : 0;
  const previewTtc = previewHt + previewTva;
  const previewNet = previewTtc + previewTimbre;
  const previewRs =
    docType === "FACTURE" && rsTaux > 0 && previewNet >= (settings?.rsSeuilMillimes ?? 1000000)
      ? Math.round((previewTtc * rsTaux) / 100)
      : 0;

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

  async function runAction(id: string, action: string) {
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const d = await res.json();
      notify(`Opération réussie (${d.numero}) !`);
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
      notify("Paramètres Loi de Finances Tunisie sauvegardés !");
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

      {/* Fiscal Header & KPIs */}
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
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setShowCreate(true)}
              className="flex-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Nouveau document
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Paramètres Loi de Finances Tunisie"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Type filter pills + Accountant Sales Journal Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
        <a
          href="/api/invoices/export"
          className="px-3 py-1.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/30 text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Download className="w-3.5 h-3.5" /> Journal des Ventes (CSV Comptable)
        </a>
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
                <th className="py-3 px-3 text-right">TVA + Timbre</th>
                <th className="py-3 px-3 text-right">Net à Payer (TND)</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3 text-right">Actions &amp; PDF</th>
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
                  <td className="py-3 px-3 text-right font-mono text-slate-500">
                    {formatTndClient(inv.totalTvaMillimes + inv.timbreFiscalMillimes)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold">
                    {formatTndClient(inv.netAPayerMillimes)}
                    {inv.rsMontantMillimes > 0 && (
                      <div className="text-[10px] text-amber-600">
                        RS ({inv.rsTaux}%) : {formatTndClient(inv.rsMontantMillimes)}{" "}
                        {inv.rsCertificatTejNum ? `· Tej #${inv.rsCertificatTejNum}` : "(Tej en attente)"}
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
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-mono text-[10px] font-semibold"
                        title="Export XML TEIF (El Fatoora / TTN)"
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
                        className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold text-[10px]"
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
                        className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-600 hover:text-white font-semibold inline-flex items-center gap-0.5"
                      >
                        <FileText className="w-3 h-3" /> Facture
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
                        title="Émettre une facture d'avoir"
                      >
                        <RotateCcw className="w-3 h-3" /> Avoir
                      </button>
                    )}
                    {!inv.locked && (
                      <button
                        onClick={() => deleteDraft(inv.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500"
                        title="Supprimer brouillon"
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

      {/* CREATE DOCUMENT MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={createDoc}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto custom-scroll p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold">Nouveau Document Commercial (Conforme Loi de Finances Tunisie)</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                Fermer
              </button>
            </div>

            {error && <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 font-semibold">{error}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">Type de document</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as "DEVIS" | "BC" | "FACTURE")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                >
                  <option value="DEVIS">Devis Commercial</option>
                  <option value="BC">Bon de Commande (BC)</option>
                  <option value="FACTURE">Facture (Timbre + RS)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-500 block mb-1">Raison sociale / Établissement client *</label>
                <input
                  required
                  value={clientNom}
                  onChange={(e) => setClientNom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Matricule Fiscal Client</label>
                <input
                  placeholder="1234567/A/M/000"
                  value={clientMf}
                  onChange={(e) => setClientMf(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Email client</label>
                <input
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Mode de règlement</label>
                <select
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option>Virement bancaire</option>
                  <option>Chèque bancaire</option>
                  <option>Traite / Lettre de change</option>
                  <option>Flouci / D17 / Konnect</option>
                </select>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">Lignes de prestations (en TND)</span>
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
                  + Ajouter une ligne
                </button>
              </div>
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    required
                    placeholder="Désignation"
                    value={l.designation}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].designation = e.target.value;
                      setLines(next);
                    }}
                    className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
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
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    title="Quantité"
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
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    title="Prix unitaire HT en TND"
                  />
                  <select
                    value={l.tauxTva}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].tauxTva = Number(e.target.value);
                      setLines(next);
                    }}
                    className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                  >
                    <option value={19}>TVA 19%</option>
                    <option value={7}>TVA 7%</option>
                    <option value={0}>TVA 0%</option>
                  </select>
                  <button
                    type="button"
                    disabled={lines.length === 1}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="col-span-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Suspension TVA + RS */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exonerationTva}
                    onChange={(e) => setExonerationTva(e.target.checked)}
                  />
                  Vente en suspension / exonération de TVA
                </label>
                {docType === "FACTURE" && (
                  <label className="inline-flex items-center gap-2">
                    <span>Retenue à la Source (RS %) :</span>
                    <input
                      type="number"
                      step="0.5"
                      value={rsTaux}
                      onChange={(e) => setRsTaux(Number(e.target.value))}
                      className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    />
                  </label>
                )}
              </div>
              {exonerationTva && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="N° Attestation de suspension de TVA"
                    value={attNum}
                    onChange={(e) => setAttNum(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    placeholder="Date attestation (ex: 15/02/2026)"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              )}
            </div>

            {/* Live Totals Preview */}
            <div className="p-4 rounded-xl bg-slate-900 text-white grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
              <div>
                <div className="text-[10px] text-slate-400">TOTAL HT</div>
                <div className="font-bold">{formatTndClient(previewHt)}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">TVA + TIMBRE</div>
                <div className="font-bold">{formatTndClient(previewTva + previewTimbre)}</div>
              </div>
              <div>
                <div className="text-[10px] text-emerald-400">NET À PAYER (TND)</div>
                <div className="font-bold text-emerald-400">{formatTndClient(previewNet)}</div>
              </div>
              <div>
                <div className="text-[10px] text-amber-400">RS INDICATIVE (TEJ)</div>
                <div className="font-bold text-amber-300">{formatTndClient(previewRs)}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Créer le document
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FISCAL SETTINGS MODAL */}
      {showSettings && settings && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveFiscalSettings}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <h2 className="text-base font-bold">Paramètres Fiscaux — Loi de Finances Tunisie</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">Raison sociale</label>
                <input
                  value={settings.raisonSociale}
                  onChange={(e) => setSettings({ ...settings, raisonSociale: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Matricule Fiscal</label>
                <input
                  value={settings.matriculeFiscal}
                  onChange={(e) => setSettings({ ...settings, matriculeFiscal: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">RNE</label>
                <input
                  value={settings.rne}
                  onChange={(e) => setSettings({ ...settings, rne: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">RIB / IBAN</label>
                <input
                  value={settings.ribIban}
                  onChange={(e) => setSettings({ ...settings, ribIban: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">TVA Défaut (%)</label>
                <input
                  type="number"
                  value={settings.tvaDefaut}
                  onChange={(e) => setSettings({ ...settings, tvaDefaut: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Droit de Timbre (millimes — 1000 = 1 DT)</label>
                <input
                  type="number"
                  value={settings.timbreFiscalMillimes}
                  onChange={(e) => setSettings({ ...settings, timbreFiscalMillimes: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Taux RS défaut (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.rsTauxDefaut}
                  onChange={(e) => setSettings({ ...settings, rsTauxDefaut: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Exercice fiscal</label>
                <input
                  type="number"
                  value={settings.exerciceActif}
                  onChange={(e) => setSettings({ ...settings, exerciceActif: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="text-slate-500 block mb-1">Logo EDUGO (PNG / JPG affiché sur les PDF Devis &amp; Factures)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setSettings({ ...settings, logoDataUrl: String(reader.result || "") });
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="text-xs"
                  />
                  {settings.logoDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={settings.logoDataUrl} alt="Logo" className="h-9 rounded border border-slate-200" />
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSettings(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TEJ / RS CERTIFICATE MODAL */}
      {rsEditInv && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold">Certificat Retenue à la Source (Tej) — {rsEditInv.numero}</h3>
            <p className="text-slate-500">
              RS calculée ({rsEditInv.rsTaux}%) : <strong>{formatTndClient(rsEditInv.rsMontantMillimes)}</strong>
            </p>
            <div>
              <label className="text-slate-500 block mb-1">N° Certificat Tej reçu</label>
              <input
                value={tejInput}
                onChange={(e) => setTejInput(e.target.value)}
                placeholder="ex: TEJ-2026-88412"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Référence virement / chèque</label>
              <input
                value={refPayInput}
                onChange={(e) => setRefPayInput(e.target.value)}
                placeholder="ex: VIR BIAT 04/03/2026"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setRsEditInv(null)} className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700">
                Annuler
              </button>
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
