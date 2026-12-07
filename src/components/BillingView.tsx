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
  Pencil,
  Copy,
  CreditCard,
  Receipt,
  Mail,
  MessageCircle,
  Landmark,
  CalendarClock,
  AlertTriangle,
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

interface PaymentRecord {
  id: string;
  recuNumero: string;
  montantMillimes: number;
  datePaiement: string;
  dateEncaissement: string | null;
  modePaiement: string;
  banque: string;
  reference: string;
  statut: "ENCAISSE" | "EN_ATTENTE" | "IMPAYE";
  notes: string;
}

interface InvoiceRecord {
  id: string;
  numero: string;
  type: "DEVIS" | "BC" | "FACTURE" | "AVOIR";
  statut: string;
  locked: boolean;
  schoolId?: string | null;
  school?: { id: string; nom: string; telephone: string; email: string } | null;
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
  payments?: PaymentRecord[];
}

interface ContractSchool {
  id: string;
  nom: string;
  gouvernorat: string;
  stage: string;
  offreCible: string;
  nbElevesNum: number;
  montantEstimeMillimes: number;
  matriculeFiscalClient: string;
  adresse: string;
  email: string;
  telephone: string;
  contratDebut: string | null;
  contratFin: string | null;
  renouvellementAuto: boolean;
}

interface ExpenseRecord {
  id: string;
  fournisseur: string;
  fournisseurMf: string;
  categorie: string;
  description: string;
  dateDepense: string;
  montantHtMillimes: number;
  tauxTva: number;
  montantTvaMillimes: number;
  timbreMillimes: number;
  montantTtcMillimes: number;
  rsMontantMillimes: number;
  statut: "A_PAYER" | "PAYEE";
  modePaiement: string;
  reference: string;
}

interface FiscalDeclaration {
  month: string;
  caHtMillimes: number;
  depensesHtMillimes: number;
  margeNetteHtMillimes: number;
  tvaCollecteeMillimes: number;
  tvaDeductibleMillimes: number;
  tvaNetteAPayerMillimes: number;
  timbreCollecteMillimes: number;
  rsClientsMillimes: number;
  rsFournisseursMillimes: number;
  totalDeclarationMensuelleMillimes: number;
  nbFactures: number;
  nbDepenses: number;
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

const EXPENSE_CATS = [
  { id: "HEBERGEMENT_CLOUD", label: "Cloud & Serveurs (Vercel/DB)" },
  { id: "PRESTATAIRE_PEDAGO", label: "Rédaction / Contenu CNP" },
  { id: "MARKETING", label: "Marketing & Acquisition" },
  { id: "TELECOM", label: "Télécom & Déplacements" },
  { id: "LOYER_BUREAU", label: "Loyer & Charges Bureau" },
  { id: "JURIDIQUE_COMPTA", label: "Comptable & Juridique" },
  { id: "AUTRE", label: "Autre dépense" },
];

const PAYMENT_MODES = [
  "Virement bancaire",
  "Chèque",
  "Traite",
  "Espèces",
  "Carte / D17",
  "Retenue à la source",
];

function toDateInput(d?: string | Date | null): string {
  if (!d) return new Date().toISOString().slice(0, 10);
  return new Date(d).toISOString().slice(0, 10);
}

export default function BillingView({
  prefillSchool,
  onClearPrefill,
}: {
  prefillSchool?: SchoolItem | null;
  onClearPrefill: () => void;
}) {
  const [subTab, setSubTab] = useState<"docs" | "packages" | "fiscal" | "contracts">("docs");
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [contracts, setContracts] = useState<ContractSchool[]>([]);
  const [packages, setPackages] = useState<CatalogPkg[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [docSearch, setDocSearch] = useState("");

  // Expenses & Monthly Tunisia Fiscal Declaration
  const [fiscalMonth, setFiscalMonth] = useState(new Date().toISOString().slice(0, 7));
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [declaration, setDeclaration] = useState<FiscalDeclaration | null>(null);
  const [showNewExpense, setShowNewExpense] = useState(false);
  const [exFournisseur, setExFournisseur] = useState("");
  const [exMf, setExMf] = useState("");
  const [exCat, setExCat] = useState("HEBERGEMENT_CLOUD");
  const [exDesc, setExDesc] = useState("");
  const [exDate, setExDate] = useState(toDateInput());
  const [exHtDt, setExHtDt] = useState(350);
  const [exTva, setExTva] = useState(19);
  const [exTimbreDt, setExTimbreDt] = useState(1);
  const [exRsDt, setExRsDt] = useState(0);
  const [exStatut, setExStatut] = useState<"PAYEE" | "A_PAYER">("PAYEE");
  const [exRef, setExRef] = useState("");

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [builderMobileTab, setBuilderMobileTab] = useState<"form" | "preview">("form");
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [editingNumero, setEditingNumero] = useState<string>("");
  const [previewInv, setPreviewInv] = useState<InvoiceRecord | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [rsEditInv, setRsEditInv] = useState<InvoiceRecord | null>(null);
  const [tejInput, setTejInput] = useState("");
  const [refPayInput, setRefPayInput] = useState("");

  // Multi-installment Payment Modal
  const [payModalInv, setPayModalInv] = useState<InvoiceRecord | null>(null);
  const [payMontantDt, setPayMontantDt] = useState(0);
  const [payDate, setPayDate] = useState(toDateInput());
  const [payDateEnc, setPayDateEnc] = useState("");
  const [payMode, setPayMode] = useState("Virement bancaire");
  const [payBanque, setPayBanque] = useState("");
  const [payRef, setPayRef] = useState("");
  const [payStatut, setPayStatut] = useState<"ENCAISSE" | "EN_ATTENTE" | "IMPAYE">("ENCAISSE");
  const [payNotes, setPayNotes] = useState("");

  // Package Modal (Create OR Edit)
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pCode, setPCode] = useState("");
  const [pNom, setPNom] = useState("");
  const [pCat, setPCat] = useState("LICENCE_B2B");
  const [pUnite, setPUnite] = useState("Forfait / an");
  const [pPrixDt, setPPrixDt] = useState(2500);
  const [pTva, setPTva] = useState(19);
  const [pVague, setPVague] = useState("V1");
  const [pDesc, setPDesc] = useState("");

  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Split-Screen Document Builder State
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolMatches, setSchoolMatches] = useState<SchoolItem[]>([]);
  const [docType, setDocType] = useState<"DEVIS" | "BC" | "FACTURE">("DEVIS");
  const [clientNom, setClientNom] = useState("");
  const [clientMf, setClientMf] = useState("");
  const [clientAdresse, setClientAdresse] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [dateEmission, setDateEmission] = useState(toDateInput());
  const [dateEcheance, setDateEcheance] = useState(toDateInput(new Date(Date.now() + 30 * 86400 * 1000)));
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
    setTimeout(() => setToast(""), 2800);
  };

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter) params.set("type", typeFilter);
    if (statusFilter) params.set("statut", statusFilter);
    const [invRes, pkgRes, expRes] = await Promise.all([
      fetch(`/api/invoices?${params.toString()}`),
      fetch("/api/packages"),
      fetch(`/api/expenses${fiscalMonth ? `?month=${fiscalMonth}` : ""}`),
    ]);
    if (invRes.ok) {
      const d = await invRes.json();
      setInvoices(d.items || []);
      setContracts(d.contracts || []);
      if (d.settings) setSettings(d.settings);
      // Keep payment modal synced if open
      setPayModalInv((curr) =>
        curr ? (d.items || []).find((x: InvoiceRecord) => x.id === curr.id) || curr : null
      );
    }
    if (pkgRes.ok) {
      const p = await pkgRes.json();
      setPackages(p.items || []);
    }
    if (expRes.ok) {
      const ex = await expRes.json();
      setExpenses(ex.items || []);
      setDeclaration(ex.declaration || null);
    }
  }, [typeFilter, statusFilter, fiscalMonth]);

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

  function openNewBuilder() {
    setEditingInvoiceId(null);
    setEditingNumero("");
    setDocType("DEVIS");
    setClientNom("");
    setClientMf("");
    setClientAdresse("");
    setClientEmail("");
    setSchoolId(null);
    setDateEmission(toDateInput());
    setDateEcheance(toDateInput(new Date(Date.now() + 30 * 86400 * 1000)));
    setExonerationTva(false);
    setAttNum("");
    setAttDate("");
    setRsTaux(settings?.rsTauxDefaut ?? 1.5);
    setModePaiement("Virement bancaire");
    setNotes("");
    setLines([
      {
        designation: "Pack Pilote Examens (9ème année & 4ème Bac)",
        quantite: 1,
        prixUnitaireDinars: 3500,
        remisePct: 0,
        tauxTva: settings?.tvaDefaut ?? 19,
      },
    ]);
    setError("");
    setShowCreate(true);
  }

  function openEditDraft(inv: InvoiceRecord) {
    setEditingInvoiceId(inv.id);
    setEditingNumero(inv.numero);
    setDocType(inv.type === "AVOIR" ? "FACTURE" : inv.type);
    setClientNom(inv.clientNom);
    setClientMf(inv.clientMf || "");
    setClientAdresse(inv.clientAdresse || "");
    setClientEmail(inv.clientEmail || "");
    setSchoolId(inv.schoolId || null);
    setDateEmission(toDateInput(inv.dateEmission));
    setDateEcheance(toDateInput(inv.dateEcheance));
    setExonerationTva(inv.exonerationTva);
    setAttNum(inv.attestationSuspensionNum || "");
    setAttDate(inv.attestationSuspensionDate || "");
    setRsTaux(inv.rsTaux || 0);
    setModePaiement(inv.modePaiement || "Virement bancaire");
    setNotes(inv.notes || "");
    setLines(
      inv.items.map((it) => ({
        designation: it.designation,
        quantite: it.quantite,
        prixUnitaireDinars: it.prixUnitaireMillimes / 1000,
        remisePct: it.remisePct,
        tauxTva: it.tauxTva,
      }))
    );
    setError("");
    setShowCreate(true);
  }

  function openPaymentModal(inv: InvoiceRecord) {
    const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
    const reste = Math.max(0, netDu - inv.montantPayeMillimes);
    setPayModalInv(inv);
    setPayMontantDt(Number((reste / 1000).toFixed(3)));
    setPayDate(toDateInput());
    setPayDateEnc("");
    setPayMode(inv.modePaiement || "Virement bancaire");
    setPayBanque("");
    setPayRef("");
    setPayStatut("ENCAISSE");
    setPayNotes("");
  }

  function applySchoolToBuilder(s: {
    id: string;
    nom: string;
    matriculeFiscalClient?: string;
    adresse: string;
    delegation?: string;
    gouvernorat: string;
    email: string;
  }) {
    setSchoolId(s.id);
    setClientNom(s.nom);
    setClientMf(s.matriculeFiscalClient || "");
    setClientAdresse(
      s.adresse && s.adresse !== "Non communiqué"
        ? s.adresse
        : `${s.delegation ? `${s.delegation}, ` : ""}${s.gouvernorat}`
    );
    setClientEmail(s.email && s.email !== "Non communiqué" ? s.email : "");
    setSchoolSearch("");
    setSchoolMatches([]);
  }

  useEffect(() => {
    if (prefillSchool) {
      setEditingInvoiceId(null);
      setEditingNumero("");
      applySchoolToBuilder(prefillSchool);
      setDateEmission(toDateInput());
      setDateEcheance(toDateInput(new Date(Date.now() + 30 * 86400 * 1000)));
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

  async function submitDocument(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payload = {
      type: docType,
      schoolId,
      clientNom,
      clientMf,
      clientAdresse,
      clientEmail,
      dateEmission,
      dateEcheance,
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
    };

    const res = editingInvoiceId
      ? await fetch(`/api/invoices/${editingInvoiceId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "UPDATE_DRAFT", ...payload }),
        })
      : await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Erreur enregistrement document");
      return;
    }
    setShowCreate(false);
    setEditingInvoiceId(null);
    notify(editingInvoiceId ? `Brouillon ${d.numero} mis à jour !` : `Document ${d.numero} créé !`);
    loadData();
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payModalInv) return;
    const montantMillimes = Math.round(Number(payMontantDt) * 1000);
    if (montantMillimes <= 0) return;
    const res = await fetch(`/api/invoices/${payModalInv.id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        montantMillimes,
        datePaiement: payDate,
        dateEncaissement: payDateEnc || null,
        modePaiement: payMode,
        banque: payBanque,
        reference: payRef,
        statut: payStatut,
        notes: payNotes,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      notify(`Règlement ${d.payment.recuNumero} enregistré !`);
      setPayRef("");
      setPayNotes("");
      await loadData();
    } else {
      notify(d.error || "Erreur règlement");
    }
  }

  async function updatePaymentStatus(invoiceId: string, paymentId: string, statut: "ENCAISSE" | "EN_ATTENTE" | "IMPAYE") {
    const res = await fetch(`/api/invoices/${invoiceId}/payments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, statut }),
    });
    if (res.ok) {
      notify(`Statut règlement passé à ${statut}.`);
      loadData();
    }
  }

  async function deletePayment(invoiceId: string, paymentId: string) {
    const res = await fetch(`/api/invoices/${invoiceId}/payments?paymentId=${paymentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify("Règlement supprimé.");
      loadData();
    }
  }

  function openNewPkgModal() {
    setEditingPkgId(null);
    setPCode("");
    setPNom("");
    setPCat("LICENCE_B2B");
    setPUnite("Forfait / an");
    setPPrixDt(2500);
    setPTva(19);
    setPVague("V1");
    setPDesc("");
    setShowPkgModal(true);
  }

  function openEditPkgModal(pkg: CatalogPkg) {
    setEditingPkgId(pkg.id);
    setPCode(pkg.code);
    setPNom(pkg.nom);
    setPCat(pkg.categorie);
    setPUnite(pkg.unite);
    setPPrixDt(pkg.prixUnitaireMillimes / 1000);
    setPTva(pkg.tauxTva);
    setPVague(pkg.vagueCible);
    setPDesc(pkg.description);
    setShowPkgModal(true);
  }

  async function savePackage(e: React.FormEvent) {
    e.preventDefault();
    const res = editingPkgId
      ? await fetch("/api/packages", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingPkgId,
            nom: pNom,
            categorie: pCat,
            description: pDesc,
            unite: pUnite,
            prixUnitaireMillimes: Math.round(Number(pPrixDt) * 1000),
            tauxTva: Number(pTva),
            vagueCible: pVague,
          }),
        })
      : await fetch("/api/packages", {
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
      notify(d.error || "Erreur sauvegarde package");
      return;
    }
    setShowPkgModal(false);
    notify(editingPkgId ? `Package ${pCode} mis à jour !` : `Package ${d.code} ajouté !`);
    loadData();
  }

  async function deletePackage(id: string) {
    await fetch(`/api/packages?id=${id}`, { method: "DELETE" });
    notify("Package supprimé.");
    loadData();
  }

  async function runAction(id: string, action: string, extra?: Record<string, unknown>) {
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    if (res.ok) {
      const d = await res.json();
      notify(`Opération réussie (${d.numero}) !`);
      setPreviewInv(null);
      loadData();
    } else {
      const d = await res.json().catch(() => ({}));
      notify(d.error || "Opération refusée");
    }
  }

  async function deleteDraft(id: string) {
    const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Brouillon supprimé.");
      loadData();
    }
  }

  async function createExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fournisseur: exFournisseur,
        fournisseurMf: exMf,
        categorie: exCat,
        description: exDesc,
        dateDepense: exDate,
        montantHtMillimes: Math.round(Number(exHtDt) * 1000),
        tauxTva: Number(exTva),
        timbreMillimes: Math.round(Number(exTimbreDt) * 1000),
        rsMontantMillimes: Math.round(Number(exRsDt) * 1000),
        statut: exStatut,
        reference: exRef,
      }),
    });
    if (res.ok) {
      setShowNewExpense(false);
      setExFournisseur("");
      setExDesc("");
      setExRef("");
      notify("Dépense fournisseur enregistrée !");
      loadData();
    }
  }

  async function updateContractDates(schoolIdTarget: string, contratDebut: string, contratFin: string, renouvellementAuto: boolean) {
    const res = await fetch(`/api/schools/${schoolIdTarget}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contratDebut: contratDebut || null,
        contratFin: contratFin || null,
        renouvellementAuto,
      }),
    });
    if (res.ok) {
      notify("Dates de contrat mises à jour !");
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

  function buildInvoiceSendMailto(inv: InvoiceRecord): string {
    const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
    const reste = Math.max(0, netDu - inv.montantPayeMillimes);
    const isOverdue =
      inv.type === "FACTURE" &&
      inv.statut !== "PAYEE" &&
      inv.statut !== "ANNULEE" &&
      inv.dateEcheance &&
      new Date(inv.dateEcheance) < new Date();
    const subject = isOverdue
      ? `Relance paiement — Facture ${inv.numero} (${inv.clientNom})`
      : `${inv.type} ${inv.numero} — EDUGO Tunisie`;
    const body = isOverdue
      ? `Bonjour,\n\nSauf erreur de notre part, la facture ${inv.numero} d'un montant net de ${formatTndClient(netDu)} (reste à payer : ${formatTndClient(reste)}) est arrivée à échéance le ${new Date(inv.dateEcheance!).toLocaleDateString("fr-TN")}.\n\nMerci de nous confirmer la date de règlement ou votre référence de virement/chèque.\n\nCordialement,\n${settings?.raisonSociale || "EDUGO EdTech SARL"}\nRIB : ${settings?.ribIban || ""}`
      : `Bonjour,\n\nVeuillez trouver ci-joint votre document ${inv.type} N° ${inv.numero} d'un montant net de ${formatTndClient(inv.netAPayerMillimes)}.\n\nRestant à votre disposition,\n${settings?.raisonSociale || "EDUGO EdTech SARL"}`;
    return `mailto:${encodeURIComponent(inv.clientEmail || inv.school?.email || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function buildInvoiceWhatsApp(inv: InvoiceRecord): string | null {
    const rawTel = inv.school?.telephone || "";
    const digits = rawTel.split(/[\/;]/)[0].replace(/\D/g, "");
    if (digits.length < 8) return null;
    const intl = digits.startsWith("216") ? digits : `216${digits.slice(-8)}`;
    const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
    const reste = Math.max(0, netDu - inv.montantPayeMillimes);
    const text =
      inv.type === "FACTURE" && reste > 0
        ? `Bonjour ${inv.clientNom}, voici un rappel concernant votre facture EDUGO ${inv.numero} (Net : ${formatTndClient(netDu)}, reste à régler : ${formatTndClient(reste)}). Merci beaucoup !`
        : `Bonjour ${inv.clientNom}, nous venons d'émettre votre ${inv.type} EDUGO N° ${inv.numero} (${formatTndClient(inv.netAPayerMillimes)}). N'hésitez pas si vous avez la moindre question.`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  }

  const visibleInvoices = invoices.filter((i) => {
    if (!docSearch.trim()) return true;
    const s = docSearch.toLowerCase();
    return i.numero.toLowerCase().includes(s) || i.clientNom.toLowerCase().includes(s) || (i.clientMf || "").toLowerCase().includes(s);
  });

  const totalFactureTtc = invoices
    .filter((i) => i.type === "FACTURE" && i.statut !== "ANNULEE" && i.statut !== "BROUILLON")
    .reduce((a, b) => a + Math.max(0, b.netAPayerMillimes - b.rsMontantMillimes), 0);
  const totalPaye = invoices
    .filter((i) => i.type === "FACTURE" && i.statut !== "ANNULEE")
    .reduce((a, b) => a + b.montantPayeMillimes, 0);
  const totalEnAttenteCheques = invoices.reduce(
    (sum, i) =>
      sum +
      (i.payments || [])
        .filter((p) => p.statut === "EN_ATTENTE")
        .reduce((ps, p) => ps + p.montantMillimes, 0),
    0
  );
  const totalDevis = invoices
    .filter((i) => i.type === "DEVIS" && !["ANNULEE", "REFUSEE", "EXPIREE"].includes(i.statut))
    .reduce((a, b) => a + b.totalTtcMillimes, 0);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Top Sub-Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex overflow-x-auto no-scrollbar sm:inline-flex sm:flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 p-1 bg-white dark:bg-slate-900 text-xs gap-1">
          {[
            { id: "docs", label: `Docs (${invoices.length})`, fullLabel: `Devis, BC & Factures (${invoices.length})`, Icon: FileText },
            { id: "packages", label: `Offres (${packages.length})`, fullLabel: `Catalogue Offres (${packages.length})`, Icon: Package },
            { id: "fiscal", label: `Dépenses & TN`, fullLabel: `Dépenses & Déclaration TN`, Icon: Landmark },
            { id: "contracts", label: `Contrats (${contracts.length})`, fullLabel: `Contrats & Renouvellements (${contracts.length})`, Icon: CalendarClock },
          ].map(({ id, label, fullLabel, Icon }) => (
            <button
              key={id}
              onClick={() => setSubTab(id as "docs" | "packages" | "fiscal" | "contracts")}
              className={`px-3 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition min-h-[38px] ${
                subTab === id ? "bg-blue-600 text-white" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="sm:hidden">{label}</span>
              <span className="hidden sm:inline">{fullLabel}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === "packages" ? (
            <button
              onClick={openNewPkgModal}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Créer une Offre / Package
            </button>
          ) : subTab === "fiscal" ? (
            <button
              onClick={() => setShowNewExpense(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Ajouter Dépense Fournisseur
            </button>
          ) : (
            <>
              <button
                onClick={openNewBuilder}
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
              <a
                href="/api/invoices/export"
                className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Journal Comptable CSV
              </a>
            </>
          )}
        </div>
      </div>

      {/* ==================== TAB 1: DOCUMENTS ==================== */}
      {subTab === "docs" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 font-medium">CA Facturé Net (après RS)</div>
              <div className="text-xl font-bold font-mono mt-1">{formatTndClient(totalFactureTtc)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 font-medium">Encaissé (multi-tranches)</div>
              <div className="text-xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
                {formatTndClient(totalPaye)}
              </div>
              {totalEnAttenteCheques > 0 && (
                <div className="text-[11px] text-amber-600 font-mono mt-0.5">
                  + {formatTndClient(totalEnAttenteCheques)} chèques/traites en attente
                </div>
              )}
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 font-medium">Reste à encaisser</div>
              <div className="text-xl font-bold font-mono mt-1 text-amber-600 dark:text-amber-400">
                {formatTndClient(Math.max(0, totalFactureTtc - totalPaye))}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 font-medium">Devis actifs en cours</div>
              <div className="text-xl font-bold font-mono mt-1 text-blue-600 dark:text-blue-400">
                {formatTndClient(totalDevis)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {["", "DEVIS", "BC", "FACTURE", "AVOIR"].map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    typeFilter === t
                      ? "bg-slate-900 dark:bg-blue-600 text-white border-transparent"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {t || "Tous"}
                </button>
              ))}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-full text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <option value="">Tous statuts</option>
                <option value="BROUILLON">Brouillon</option>
                <option value="ENVOYEE">Envoyé</option>
                <option value="ACCEPTEE">Accepté</option>
                <option value="REFUSEE">Refusé</option>
                <option value="EMISE">Émise (validée)</option>
                <option value="PARTIELLE">Paiement partiel</option>
                <option value="PAYEE">Payée</option>
                <option value="ANNULEE">Annulée</option>
              </select>
            </div>
            <div className="relative w-full sm:w-auto sm:min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 sm:top-2.5" />
              <input
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Rechercher n°, école, MF..."
                className="w-full pl-8 pr-3 py-2 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          {/* Mobile Documents Cards (< md) */}
          <div className="md:hidden space-y-3">
            {visibleInvoices.length === 0 && (
              <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
                Aucun document trouvé. Cliquez sur « Créer avec Preview A4 ».
              </div>
            )}
            {visibleInvoices.map((inv) => {
              const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
              const reste = Math.max(0, netDu - inv.montantPayeMillimes);
              const paidPct = netDu > 0 ? Math.min(100, Math.round((inv.montantPayeMillimes / netDu) * 100)) : 0;
              const overdue =
                inv.type === "FACTURE" &&
                inv.statut !== "PAYEE" &&
                inv.statut !== "ANNULEE" &&
                inv.dateEcheance &&
                new Date(inv.dateEcheance) < new Date();
              const pendingChecks = (inv.payments || []).filter((p) => p.statut === "EN_ATTENTE").length;
              const waUrl = buildInvoiceWhatsApp(inv);

              return (
                <div
                  key={inv.id}
                  onClick={() => setPreviewInv(inv)}
                  className="p-4 rounded-2xl bg-white dark:bg-[#111217] border border-slate-200 dark:border-[#23252F] hover:border-[#6161FF]/60 space-y-3 text-xs cursor-pointer transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-sm flex items-center gap-1.5">
                        {inv.locked && <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                        <span className="truncate">{inv.numero}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Émis {new Date(inv.dateEmission).toLocaleDateString("fr-TN")}
                        {inv.dateEcheance && (
                          <span className={overdue ? "text-rose-500 font-bold" : ""}>
                            {" · "}Éch. {new Date(inv.dateEcheance).toLocaleDateString("fr-TN")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                      {inv.type === "DEVIS" || inv.type === "BC" ? (
                        <select
                          value={inv.statut}
                          onChange={(e) => runAction(inv.id, "SET_STATUS", { statut: e.target.value })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border bg-transparent ${
                            inv.statut === "ACCEPTEE"
                              ? "border-emerald-500/40 text-emerald-600"
                              : inv.statut === "REFUSEE" || inv.statut === "EXPIREE"
                              ? "border-rose-500/40 text-rose-600"
                              : inv.statut === "ENVOYEE"
                              ? "border-blue-500/40 text-blue-600"
                              : "border-slate-300 dark:border-slate-700 text-slate-500"
                          }`}
                        >
                          <option value="BROUILLON">BROUILLON</option>
                          <option value="ENVOYEE">ENVOYÉ</option>
                          <option value="ACCEPTEE">ACCEPTÉ</option>
                          <option value="REFUSEE">REFUSÉ</option>
                          <option value="EXPIREE">EXPIRÉ</option>
                        </select>
                      ) : (
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            inv.statut === "PAYEE"
                              ? "bg-emerald-500/15 text-emerald-600"
                              : inv.statut === "PARTIELLE"
                              ? "bg-amber-500/15 text-amber-600"
                              : inv.statut === "ANNULEE"
                              ? "bg-rose-500/15 text-rose-600"
                              : inv.statut === "EMISE"
                              ? "bg-blue-500/15 text-blue-600"
                              : "bg-slate-200 dark:bg-slate-800 text-slate-600"
                          }`}
                        >
                          {inv.statut}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white break-words">
                        {inv.clientNom}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono break-all">
                        {inv.clientMf || "MF non renseigné"}
                        {inv.rsMontantMillimes > 0 && ` · RS ${inv.rsTaux}% (${formatTndClient(inv.rsMontantMillimes)})`}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        {formatTndClient(inv.netAPayerMillimes)}
                      </div>
                      <div className="text-[11px] text-slate-400">HT {formatTndClient(inv.totalHtMillimes)}</div>
                    </div>
                  </div>

                  {inv.type === "FACTURE" && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          Payé : {formatTndClient(inv.montantPayeMillimes)} ({paidPct}%)
                        </span>
                        {reste > 0 && <span className="text-amber-600">Reste {formatTndClient(reste)}</span>}
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${paidPct}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{(inv.payments || []).length} tranche(s)</span>
                        {pendingChecks > 0 && <span className="text-amber-600 font-semibold">{pendingChecks} en attente</span>}
                        {overdue && (
                          <span className="text-rose-600 font-bold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> En retard
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-[#23252F]"
                  >
                    <button
                      onClick={() => setPreviewInv(inv)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> Aperçu
                    </button>
                    <a
                      href={`/api/invoices/${inv.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </a>
                    {inv.type === "FACTURE" && inv.statut !== "ANNULEE" && (
                      <button
                        onClick={() => openPaymentModal(inv)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold inline-flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Règlements
                      </button>
                    )}
                    {!inv.locked && (
                      <button
                        onClick={() => openEditDraft(inv)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-600 font-semibold inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Modifier
                      </button>
                    )}
                    <a
                      href={buildInvoiceSendMailto(inv)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-blue-600 inline-flex items-center gap-1 font-semibold"
                    >
                      <Mail className="w-3.5 h-3.5" /> Email
                    </a>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-600 inline-flex items-center gap-1 font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    )}
                    <button
                      onClick={() => runAction(inv.id, "DUPLICATE")}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Dupliquer
                    </button>
                    {inv.type === "DEVIS" && (
                      <button
                        onClick={() => runAction(inv.id, "CONVERT_TO_BC")}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 font-semibold inline-flex items-center gap-1"
                      >
                        <ArrowRight className="w-3.5 h-3.5" /> BC
                      </button>
                    )}
                    {(inv.type === "DEVIS" || inv.type === "BC") && (
                      <button
                        onClick={() => runAction(inv.id, "CONVERT_TO_FACTURE")}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-blue-500/10 text-blue-600 font-semibold"
                      >
                        → Facture
                      </button>
                    )}
                    {!inv.locked && inv.type === "FACTURE" && (
                      <button
                        onClick={() => runAction(inv.id, "VALIDATE")}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-blue-600 text-white font-semibold"
                      >
                        Valider
                      </button>
                    )}
                    {(inv.type === "FACTURE" || inv.type === "AVOIR") && (
                      <a
                        href={`/api/invoices/${inv.id}/teif`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-mono inline-flex items-center"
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
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold"
                      >
                        Certificat Tej
                      </button>
                    )}
                    {inv.locked && inv.type === "FACTURE" && inv.statut !== "ANNULEE" && (
                      <button
                        onClick={() => runAction(inv.id, "CREATE_AVOIR")}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 font-semibold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Avoir
                      </button>
                    )}
                    {!inv.locked && (
                      <button
                        onClick={() => deleteDraft(inv.id)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Suppr.
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Documents Table (Desktop md+) */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Mobile Contracts Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {contracts.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucune école au statut SIGNÉ pour le moment. Passez une école en « Signé » dans le CRM pour piloter son renouvellement ici.
              </div>
            )}
            {contracts.map((c) => {
              const daysLeft = c.contratFin
                ? Math.ceil((new Date(c.contratFin).getTime() - Date.now()) / 86400000)
                : null;
              return (
                <div key={c.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm">{c.nom}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.gouvernorat} · {c.nbElevesNum} élèves · {c.offreCible}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-bold text-sm">{formatTndClient(c.montantEstimeMillimes)}</div>
                      {daysLeft !== null && daysLeft <= 45 && (
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            daysLeft < 0 ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"
                          }`}
                        >
                          {daysLeft < 0 ? `Expiré (${Math.abs(daysLeft)}j)` : `J-${daysLeft}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Début contrat</label>
                      <input
                        type="date"
                        defaultValue={c.contratDebut ? toDateInput(c.contratDebut) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, e.target.value, c.contratFin ? toDateInput(c.contratFin) : "", c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Fin / Renouvellement</label>
                      <input
                        type="date"
                        defaultValue={c.contratFin ? toDateInput(c.contratFin) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, c.contratDebut ? toDateInput(c.contratDebut) : "", e.target.value, c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.renouvellementAuto}
                        onChange={(e) =>
                          updateContractDates(
                            c.id,
                            c.contratDebut ? toDateInput(c.contratDebut) : "",
                            c.contratFin ? toDateInput(c.contratFin) : "",
                            e.target.checked
                          )
                        }
                      />
                      Renouvellement tacite
                    </label>
                    <button
                      onClick={() => {
                        openNewBuilder();
                        setDocType("FACTURE");
                        applySchoolToBuilder(c);
                        setLines([
                          {
                            designation: `Renouvellement Annuel Licence EDUGO — ${c.nom} (${c.nbElevesNum} élèves)`,
                            quantite: c.offreCible === "PILOTE" ? 1 : c.nbElevesNum,
                            prixUnitaireDinars:
                              c.offreCible === "PILOTE"
                                ? 3500
                                : Math.round(c.montantEstimeMillimes / Math.max(1, c.nbElevesNum)) / 1000,
                            remisePct: 0,
                            tauxTva: settings?.tvaDefaut ?? 19,
                          },
                        ]);
                        setSubTab("docs");
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                    >
                      Facturer Renouvellement
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3">Numéro &amp; Dates</th>
                    <th className="py-3 px-3">Client / École</th>
                    <th className="py-3 px-3 text-right">Net à Payer</th>
                    <th className="py-3 px-3">Encaissement / Échéancier</th>
                    <th className="py-3 px-3">Statut</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleInvoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        Aucun document trouvé. Cliquez sur « Créer avec Preview A4 ».
                      </td>
                    </tr>
                  )}
                  {visibleInvoices.map((inv) => {
                    const netDu = Math.max(0, inv.netAPayerMillimes - inv.rsMontantMillimes);
                    const reste = Math.max(0, netDu - inv.montantPayeMillimes);
                    const paidPct = netDu > 0 ? Math.min(100, Math.round((inv.montantPayeMillimes / netDu) * 100)) : 0;
                    const overdue =
                      inv.type === "FACTURE" &&
                      inv.statut !== "PAYEE" &&
                      inv.statut !== "ANNULEE" &&
                      inv.dateEcheance &&
                      new Date(inv.dateEcheance) < new Date();
                    const pendingChecks = (inv.payments || []).filter((p) => p.statut === "EN_ATTENTE").length;
                    const waUrl = buildInvoiceWhatsApp(inv);

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold flex items-center gap-1.5">
                            {inv.locked && <Lock className="w-3 h-3 text-emerald-500" />}
                            {inv.numero}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Émis {new Date(inv.dateEmission).toLocaleDateString("fr-TN")}
                            {inv.dateEcheance && (
                              <span className={overdue ? "text-rose-500 font-bold" : ""}>
                                {" · "}Éch. {new Date(inv.dateEcheance).toLocaleDateString("fr-TN")}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold">{inv.clientNom}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {inv.clientMf || "MF non renseigné"}
                            {inv.rsMontantMillimes > 0 && ` · RS ${inv.rsTaux}% (${formatTndClient(inv.rsMontantMillimes)})`}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">{formatTndClient(inv.netAPayerMillimes)}</div>
                          <div className="text-[10px] text-slate-400">HT {formatTndClient(inv.totalHtMillimes)}</div>
                        </td>
                        <td className="py-3 px-3 min-w-[165px]">
                          {inv.type === "FACTURE" ? (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-mono">
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                  {formatTndClient(inv.montantPayeMillimes)} ({paidPct}%)
                                </span>
                                {reste > 0 && <span className="text-amber-600">Reste {formatTndClient(reste)}</span>}
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${paidPct}%` }} />
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2">
                                <span>{(inv.payments || []).length} tranche(s)</span>
                                {pendingChecks > 0 && (
                                  <span className="text-amber-600 font-semibold">{pendingChecks} en attente</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {inv.type === "DEVIS" || inv.type === "BC" ? (
                            <select
                              value={inv.statut}
                              onChange={(e) => runAction(inv.id, "SET_STATUS", { statut: e.target.value })}
                              className={`px-2 py-1 rounded-full text-[10px] font-bold border bg-transparent cursor-pointer ${
                                inv.statut === "ACCEPTEE"
                                  ? "border-emerald-500/40 text-emerald-600"
                                  : inv.statut === "REFUSEE" || inv.statut === "EXPIREE"
                                  ? "border-rose-500/40 text-rose-600"
                                  : inv.statut === "ENVOYEE"
                                  ? "border-blue-500/40 text-blue-600"
                                  : "border-slate-300 dark:border-slate-700 text-slate-500"
                              }`}
                            >
                              <option value="BROUILLON">BROUILLON</option>
                              <option value="ENVOYEE">ENVOYÉ</option>
                              <option value="ACCEPTEE">ACCEPTÉ</option>
                              <option value="REFUSEE">REFUSÉ</option>
                              <option value="EXPIREE">EXPIRÉ</option>
                            </select>
                          ) : (
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  inv.statut === "PAYEE"
                                    ? "bg-emerald-500/15 text-emerald-600"
                                    : inv.statut === "PARTIELLE"
                                    ? "bg-amber-500/15 text-amber-600"
                                    : inv.statut === "ANNULEE"
                                    ? "bg-rose-500/15 text-rose-600"
                                    : inv.statut === "EMISE"
                                    ? "bg-blue-500/15 text-blue-600"
                                    : "bg-slate-200 dark:bg-slate-800 text-slate-600"
                                }`}
                              >
                                {inv.statut}
                              </span>
                              {overdue && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 text-[9px] font-bold inline-flex items-center gap-0.5">
                                  <AlertTriangle className="w-2.5 h-2.5" /> EN RETARD
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                          <button
                            onClick={() => setPreviewInv(inv)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold hover:opacity-90"
                            title="Aperçu A4"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                          <a
                            href={`/api/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                            title="Télécharger PDF"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </a>
                          {!inv.locked && (
                            <button
                              onClick={() => openEditDraft(inv)}
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 hover:bg-blue-600 hover:text-white font-semibold"
                              title="Modifier ce brouillon"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => runAction(inv.id, "DUPLICATE")}
                            className="inline-flex items-center px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Dupliquer ce document"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <a
                            href={buildInvoiceSendMailto(inv)}
                            className="inline-flex items-center px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-blue-600"
                            title="Envoyer / Relancer par Email"
                          >
                            <Mail className="w-3 h-3" />
                          </a>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center px-2 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-600 hover:bg-emerald-600 hover:text-white"
                              title="Envoyer / Relancer par WhatsApp"
                            >
                              <MessageCircle className="w-3 h-3" />
                            </a>
                          )}
                          {inv.type === "FACTURE" && inv.statut !== "ANNULEE" && (
                            <button
                              onClick={() => openPaymentModal(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                              title="Gérer les paiements multi-tranches & reçus PDF"
                            >
                              <CreditCard className="w-3 h-3" /> Règlements
                            </button>
                          )}
                          {(inv.type === "FACTURE" || inv.type === "AVOIR") && (
                            <a
                              href={`/api/invoices/${inv.id}/teif`}
                              className="inline-flex items-center px-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-[10px]"
                              title="XML TEIF Tunisie"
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
                              className="px-1.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold text-[10px]"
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
                              className="px-2 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                            >
                              Valider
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
                              title="Supprimer brouillon"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ==================== TAB 2: CATALOGUE OFFRES & PACKAGES (EDITABLE!) ==================== */}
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
                    <button
                      onClick={() => openEditPkgModal(pkg)}
                      className="text-slate-400 hover:text-blue-500"
                      title="Modifier ce package"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deletePackage(pkg.id)}
                      className="text-slate-400 hover:text-rose-500"
                      title="Supprimer ce package"
                    >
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
                    openNewBuilder();
                    insertPackageLine(pkg, true);
                    setSubTab("docs");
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

      {/* ==================== TAB 3: DÉPENSES & DÉCLARATION MENSUELLE TUNISIE ==================== */}
      {subTab === "fiscal" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm">Tableau de Déclaration Mensuelle — Recette des Finances (Tunisie)</h3>
              <p className="text-[11px] text-slate-500">
                Synthèse TVA collectée / déductible, Timbre fiscal (1,000 TND/facture), Retenues à la source et Marge Nette HT.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-slate-500 font-semibold">Période :</label>
              <input
                type="month"
                value={fiscalMonth}
                onChange={(e) => setFiscalMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <button
                onClick={() => setFiscalMonth("")}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Tout l&apos;exercice
              </button>
            </div>
          </div>

          {declaration && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">CA HT vs Dépenses HT</div>
                <div className="text-lg font-bold font-mono mt-1 text-emerald-600">
                  {formatTndClient(declaration.margeNetteHtMillimes)}
                </div>
                <div className="text-[10px] text-slate-500 mt-1 font-mono">
                  Ventes : {formatTndClient(declaration.caHtMillimes)} · Achats : {formatTndClient(declaration.depensesHtMillimes)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">
                  {declaration.tvaNetteAPayerMillimes >= 0 ? "TVA Nette à Payer" : "Crédit de TVA (report)"}
                </div>
                <div
                  className={`text-lg font-bold font-mono mt-1 ${
                    declaration.tvaNetteAPayerMillimes >= 0 ? "text-amber-600" : "text-emerald-600"
                  }`}
                >
                  {formatTndClient(Math.abs(declaration.tvaNetteAPayerMillimes))}
                </div>
                <div className="text-[10px] text-slate-500 mt-1 font-mono">
                  Coll. {formatTndClient(declaration.tvaCollecteeMillimes)} − Déd. {formatTndClient(declaration.tvaDeductibleMillimes)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">Timbre Fiscal &amp; RS</div>
                <div className="text-lg font-bold font-mono mt-1">
                  {formatTndClient(declaration.timbreCollecteMillimes + declaration.rsFournisseursMillimes)}
                </div>
                <div className="text-[10px] text-slate-500 mt-1 font-mono">
                  Timbre {formatTndClient(declaration.timbreCollecteMillimes)} · RS Fourn. {formatTndClient(declaration.rsFournisseursMillimes)}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
                <div className="text-[11px] text-blue-100 font-semibold">Total à déclarer (Recette Finances)</div>
                <div className="text-xl font-black font-mono mt-1">
                  {formatTndClient(declaration.totalDeclarationMensuelleMillimes)}
                </div>
                <div className="text-[10px] text-blue-100 mt-1">
                  {declaration.nbFactures} facture(s) · {declaration.nbDepenses} dépense(s) · RS clients {formatTndClient(declaration.rsClientsMillimes)}
                </div>
              </div>
            </div>
          )}

          {/* Expenses Mobile Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {expenses.length === 0 && (
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
                Aucune dépense enregistrée sur cette période.
              </div>
            )}
            {expenses.map((ex) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{ex.fournisseur}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(ex.dateDepense).toLocaleDateString("fr-TN")} ·{" "}
                      {EXPENSE_CATS.find((c) => c.id === ex.categorie)?.label || ex.categorie}
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      await fetch("/api/expenses", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: ex.id, statut: ex.statut === "PAYEE" ? "A_PAYER" : "PAYEE" }),
                      });
                      loadData();
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      ex.statut === "PAYEE"
                        ? "bg-emerald-500/15 text-emerald-600"
                        : "bg-amber-500/15 text-amber-600"
                    }`}
                  >
                    {ex.statut}
                  </button>
                </div>
                <div className="text-slate-600 dark:text-slate-300 break-words">{ex.description}</div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-mono text-[11px]">
                  <div>
                    <div className="text-slate-400">HT</div>
                    <div>{formatTndClient(ex.montantHtMillimes)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">TVA Déd.</div>
                    <div className="text-emerald-600">{formatTndClient(ex.montantTvaMillimes)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400">TTC</div>
                    <div className="font-bold">{formatTndClient(ex.montantTtcMillimes)}</div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={async () => {
                      await fetch(`/api/expenses?id=${ex.id}`, { method: "DELETE" });
                      loadData();
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Expenses Table (Desktop md+) */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Mobile Contracts Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {contracts.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucune école au statut SIGNÉ pour le moment. Passez une école en « Signé » dans le CRM pour piloter son renouvellement ici.
              </div>
            )}
            {contracts.map((c) => {
              const daysLeft = c.contratFin
                ? Math.ceil((new Date(c.contratFin).getTime() - Date.now()) / 86400000)
                : null;
              return (
                <div key={c.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm">{c.nom}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.gouvernorat} · {c.nbElevesNum} élèves · {c.offreCible}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-bold text-sm">{formatTndClient(c.montantEstimeMillimes)}</div>
                      {daysLeft !== null && daysLeft <= 45 && (
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            daysLeft < 0 ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"
                          }`}
                        >
                          {daysLeft < 0 ? `Expiré (${Math.abs(daysLeft)}j)` : `J-${daysLeft}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Début contrat</label>
                      <input
                        type="date"
                        defaultValue={c.contratDebut ? toDateInput(c.contratDebut) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, e.target.value, c.contratFin ? toDateInput(c.contratFin) : "", c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Fin / Renouvellement</label>
                      <input
                        type="date"
                        defaultValue={c.contratFin ? toDateInput(c.contratFin) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, c.contratDebut ? toDateInput(c.contratDebut) : "", e.target.value, c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.renouvellementAuto}
                        onChange={(e) =>
                          updateContractDates(
                            c.id,
                            c.contratDebut ? toDateInput(c.contratDebut) : "",
                            c.contratFin ? toDateInput(c.contratFin) : "",
                            e.target.checked
                          )
                        }
                      />
                      Renouvellement tacite
                    </label>
                    <button
                      onClick={() => {
                        openNewBuilder();
                        setDocType("FACTURE");
                        applySchoolToBuilder(c);
                        setLines([
                          {
                            designation: `Renouvellement Annuel Licence EDUGO — ${c.nom} (${c.nbElevesNum} élèves)`,
                            quantite: c.offreCible === "PILOTE" ? 1 : c.nbElevesNum,
                            prixUnitaireDinars:
                              c.offreCible === "PILOTE"
                                ? 3500
                                : Math.round(c.montantEstimeMillimes / Math.max(1, c.nbElevesNum)) / 1000,
                            remisePct: 0,
                            tauxTva: settings?.tvaDefaut ?? 19,
                          },
                        ]);
                        setSubTab("docs");
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                    >
                      Facturer Renouvellement
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Fournisseur &amp; Catégorie</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">HT</th>
                    <th className="py-2.5 px-3 text-right">TVA Déd.</th>
                    <th className="py-2.5 px-3 text-right">TTC</th>
                    <th className="py-2.5 px-3">Statut</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Aucune dépense enregistrée sur cette période.
                      </td>
                    </tr>
                  )}
                  {expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                        {new Date(ex.dateDepense).toLocaleDateString("fr-TN")}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{ex.fournisseur}</div>
                        <div className="text-[10px] text-slate-500">
                          {EXPENSE_CATS.find((c) => c.id === ex.categorie)?.label || ex.categorie}
                          {ex.fournisseurMf && ` · MF ${ex.fournisseurMf}`}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[260px] truncate">{ex.description}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatTndClient(ex.montantHtMillimes)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600">{formatTndClient(ex.montantTvaMillimes)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">{formatTndClient(ex.montantTtcMillimes)}</td>
                      <td className="py-2.5 px-3">
                        <button
                          onClick={async () => {
                            await fetch("/api/expenses", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: ex.id, statut: ex.statut === "PAYEE" ? "A_PAYER" : "PAYEE" }),
                            });
                            loadData();
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ex.statut === "PAYEE"
                              ? "bg-emerald-500/15 text-emerald-600"
                              : "bg-amber-500/15 text-amber-600"
                          }`}
                        >
                          {ex.statut}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={async () => {
                            await fetch(`/api/expenses?id=${ex.id}`, { method: "DELETE" });
                            loadData();
                          }}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CONTRATS & RENOUVELLEMENTS ANNUELS ==================== */}
      {subTab === "contracts" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm">Suivi des Contrats Écoles &amp; Renouvellements Annuels (ARR)</h3>
              <p className="text-[11px] text-slate-500">
                Toutes les écoles au statut SIGNÉ ou ayant une échéance contractuelle. Générez la facture de renouvellement en 1 clic.
              </p>
            </div>
          </div>
          {/* Mobile Contracts Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {contracts.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucune école au statut SIGNÉ pour le moment. Passez une école en « Signé » dans le CRM pour piloter son renouvellement ici.
              </div>
            )}
            {contracts.map((c) => {
              const daysLeft = c.contratFin
                ? Math.ceil((new Date(c.contratFin).getTime() - Date.now()) / 86400000)
                : null;
              return (
                <div key={c.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm">{c.nom}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.gouvernorat} · {c.nbElevesNum} élèves · {c.offreCible}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-bold text-sm">{formatTndClient(c.montantEstimeMillimes)}</div>
                      {daysLeft !== null && daysLeft <= 45 && (
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            daysLeft < 0 ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"
                          }`}
                        >
                          {daysLeft < 0 ? `Expiré (${Math.abs(daysLeft)}j)` : `J-${daysLeft}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Début contrat</label>
                      <input
                        type="date"
                        defaultValue={c.contratDebut ? toDateInput(c.contratDebut) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, e.target.value, c.contratFin ? toDateInput(c.contratFin) : "", c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-0.5">Fin / Renouvellement</label>
                      <input
                        type="date"
                        defaultValue={c.contratFin ? toDateInput(c.contratFin) : ""}
                        onBlur={(e) =>
                          updateContractDates(c.id, c.contratDebut ? toDateInput(c.contratDebut) : "", e.target.value, c.renouvellementAuto)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.renouvellementAuto}
                        onChange={(e) =>
                          updateContractDates(
                            c.id,
                            c.contratDebut ? toDateInput(c.contratDebut) : "",
                            c.contratFin ? toDateInput(c.contratFin) : "",
                            e.target.checked
                          )
                        }
                      />
                      Renouvellement tacite
                    </label>
                    <button
                      onClick={() => {
                        openNewBuilder();
                        setDocType("FACTURE");
                        applySchoolToBuilder(c);
                        setLines([
                          {
                            designation: `Renouvellement Annuel Licence EDUGO — ${c.nom} (${c.nbElevesNum} élèves)`,
                            quantite: c.offreCible === "PILOTE" ? 1 : c.nbElevesNum,
                            prixUnitaireDinars:
                              c.offreCible === "PILOTE"
                                ? 3500
                                : Math.round(c.montantEstimeMillimes / Math.max(1, c.nbElevesNum)) / 1000,
                            remisePct: 0,
                            tauxTva: settings?.tvaDefaut ?? 19,
                          },
                        ]);
                        setSubTab("docs");
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                    >
                      Facturer Renouvellement
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">École Cliente</th>
                  <th className="py-2.5 px-3">Offre &amp; ARR Est.</th>
                  <th className="py-2.5 px-3">Début Contrat</th>
                  <th className="py-2.5 px-3">Fin / Renouvellement</th>
                  <th className="py-2.5 px-3">Tacite</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {contracts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Aucune école au statut SIGNÉ pour le moment. Passez une école en « Signé » dans le CRM pour piloter son renouvellement ici.
                    </td>
                  </tr>
                )}
                {contracts.map((c) => {
                  const daysLeft = c.contratFin
                    ? Math.ceil((new Date(c.contratFin).getTime() - Date.now()) / 86400000)
                    : null;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{c.nom}</div>
                        <div className="text-[10px] text-slate-500">
                          {c.gouvernorat} · {c.nbElevesNum} élèves
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <span className="font-bold">{formatTndClient(c.montantEstimeMillimes)}</span>
                        <div className="text-[10px] text-slate-500">{c.offreCible}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="date"
                          defaultValue={c.contratDebut ? toDateInput(c.contratDebut) : ""}
                          onBlur={(e) =>
                            updateContractDates(c.id, e.target.value, c.contratFin ? toDateInput(c.contratFin) : "", c.renouvellementAuto)
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-[11px]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            defaultValue={c.contratFin ? toDateInput(c.contratFin) : ""}
                            onBlur={(e) =>
                              updateContractDates(c.id, c.contratDebut ? toDateInput(c.contratDebut) : "", e.target.value, c.renouvellementAuto)
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-[11px]"
                          />
                          {daysLeft !== null && daysLeft <= 45 && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                daysLeft < 0 ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600"
                              }`}
                            >
                              {daysLeft < 0 ? `Expiré (${Math.abs(daysLeft)}j)` : `J-${daysLeft}`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={c.renouvellementAuto}
                          onChange={(e) =>
                            updateContractDates(
                              c.id,
                              c.contratDebut ? toDateInput(c.contratDebut) : "",
                              c.contratFin ? toDateInput(c.contratFin) : "",
                              e.target.checked
                            )
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => {
                            openNewBuilder();
                            setDocType("FACTURE");
                            applySchoolToBuilder(c);
                            setLines([
                              {
                                designation: `Renouvellement Annuel Licence EDUGO — ${c.nom} (${c.nbElevesNum} élèves)`,
                                quantite: c.offreCible === "PILOTE" ? 1 : c.nbElevesNum,
                                prixUnitaireDinars:
                                  c.offreCible === "PILOTE"
                                    ? 3500
                                    : Math.round(c.montantEstimeMillimes / Math.max(1, c.nbElevesNum)) / 1000,
                                remisePct: 0,
                                tauxTva: settings?.tvaDefaut ?? 19,
                              },
                            ]);
                            setSubTab("docs");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                        >
                          Facturer Renouvellement
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== MODAL: MULTI-INSTALLMENT PAYMENTS & RECEIPTS PDF ==================== */}
      {payModalInv && (
        <div
          onClick={() => setPayModalInv(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-5 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-500" /> Règlements &amp; Échéancier — {payModalInv.numero}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {payModalInv.clientNom} · Net à payer après RS :{" "}
                  <strong className="font-mono">
                    {formatTndClient(Math.max(0, payModalInv.netAPayerMillimes - payModalInv.rsMontantMillimes))}
                  </strong>{" "}
                  · Déjà encaissé :{" "}
                  <strong className="font-mono text-emerald-600">{formatTndClient(payModalInv.montantPayeMillimes)}</strong>
                </p>
              </div>
              <button onClick={() => setPayModalInv(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Recorded Tranches */}
            <div className="space-y-2">
              <div className="font-bold text-slate-500 uppercase text-[10px]">
                Historique des tranches ({(payModalInv.payments || []).length})
              </div>
              {(payModalInv.payments || []).length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500 text-center">
                  Aucun règlement enregistré. Ajoutez un acompte, un chèque daté, une traite ou un virement ci-dessous.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {(payModalInv.payments || []).map((p) => (
                    <div key={p.id} className="p-3 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold flex items-center gap-2">
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            {formatTndClient(p.montantMillimes)}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                            {p.recuNumero}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">{p.modePaiement}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Reçu le {new Date(p.datePaiement).toLocaleDateString("fr-TN")}
                          {p.dateEncaissement && ` · Échéance ${new Date(p.dateEncaissement).toLocaleDateString("fr-TN")}`}
                          {p.banque && ` · ${p.banque}`}
                          {p.reference && ` · Réf: ${p.reference}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={p.statut}
                          onChange={(e) =>
                            updatePaymentStatus(
                              payModalInv.id,
                              p.id,
                              e.target.value as "ENCAISSE" | "EN_ATTENTE" | "IMPAYE"
                            )
                          }
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border bg-white dark:bg-slate-900 ${
                            p.statut === "ENCAISSE"
                              ? "border-emerald-500 text-emerald-600"
                              : p.statut === "EN_ATTENTE"
                              ? "border-amber-500 text-amber-600"
                              : "border-rose-500 text-rose-600"
                          }`}
                        >
                          <option value="ENCAISSE">ENCAISSÉ</option>
                          <option value="EN_ATTENTE">EN ATTENTE (Chèque/Traite)</option>
                          <option value="IMPAYE">IMPAYÉ / REJETÉ</option>
                        </select>
                        <a
                          href={`/api/invoices/${payModalInv.id}/payments/${p.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> Reçu PDF
                        </a>
                        <button
                          onClick={() => deletePayment(payModalInv.id, p.id)}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add New Installment Form */}
            <form
              onSubmit={recordPayment}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="font-bold text-slate-700 dark:text-slate-200">
                + Enregistrer un règlement (acompte, solde, chèque daté, traite...)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500">Montant reçu (TND)</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={payMontantDt}
                    onChange={(e) => setPayMontantDt(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Mode de règlement</label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Statut d&apos;encaissement</label>
                  <select
                    value={payStatut}
                    onChange={(e) => setPayStatut(e.target.value as "ENCAISSE" | "EN_ATTENTE" | "IMPAYE")}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="ENCAISSE">Encaissé immédiatement</option>
                    <option value="EN_ATTENTE">En attente (chèque/traite daté)</option>
                    <option value="IMPAYE">Impayé</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Date réception</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Date encaissement / échéance</label>
                  <input
                    type="date"
                    value={payDateEnc}
                    onChange={(e) => setPayDateEnc(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Banque (ex: BIAT, Attijari)</label>
                  <input
                    value={payBanque}
                    onChange={(e) => setPayBanque(e.target.value)}
                    placeholder="BIAT / Amen Bank..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="N° Chèque / Réf. Virement / N° Traite"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Note (ex: Tranche 1/3 acompte signature)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Enregistrer le règlement &amp; générer Reçu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: INSTANT A4 PREVIEW ==================== */}
      {previewInv && (
        <div
          onClick={() => setPreviewInv(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-3xl max-h-[94vh] overflow-y-auto custom-scroll space-y-2.5 sm:space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#111217] text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#23252F] text-xs">
              <div className="font-bold flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-400" /> Mode Preview A4 — {previewInv.numero}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/invoices/${previewInv.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> PDF Officiel
                </a>
                <button onClick={() => setPreviewInv(null)} className="p-1.5 rounded-lg hover:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <InvoicePreviewA4
              numero={previewInv.numero}
              type={previewInv.type}
              statut={previewInv.statut}
              dateEmission={previewInv.dateEmission}
              dateEcheance={previewInv.dateEcheance}
              clientNom={previewInv.clientNom}
              clientMf={previewInv.clientMf}
              clientAdresse={previewInv.clientAdresse}
              clientEmail={previewInv.clientEmail}
              exonerationTva={previewInv.exonerationTva}
              attestationSuspensionNum={previewInv.attestationSuspensionNum}
              attestationSuspensionDate={previewInv.attestationSuspensionDate}
              applyTimbre={previewInv.timbreFiscalMillimes > 0}
              rsTaux={previewInv.rsTaux}
              modePaiement={previewInv.modePaiement}
              notes={previewInv.notes}
              items={previewInv.items}
              company={settings}
            />
          </div>
        </div>
      )}

      {/* ==================== MODAL: SPLIT-SCREEN BUILDER (CREATE OR EDIT DRAFT!) ==================== */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-3">
          <div className="animate-modal-pop bg-white dark:bg-[#111217] border border-slate-200 dark:border-[#23252F] rounded-2xl w-full max-w-[1340px] h-[95dvh] max-h-[95dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold truncate">
                  {editingInvoiceId
                    ? `Édition Brouillon ${editingNumero}`
                    : "Création Devis / BC / Facture — Preview A4"}
                </h2>
                <p className="hidden sm:block text-[11px] text-slate-500">
                  Sélectionnez une école CRM, ajoutez vos offres catalogue et ajustez les dates d&apos;émission/échéance.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="lg:hidden inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-950 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBuilderMobileTab("form")}
                    className={`px-2.5 py-1 rounded-md font-semibold ${
                      builderMobileTab === "form" ? "bg-blue-600 text-white" : "text-slate-500"
                    }`}
                  >
                    Formulaire
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderMobileTab("preview")}
                    className={`px-2.5 py-1 rounded-md font-semibold ${
                      builderMobileTab === "preview" ? "bg-blue-600 text-white" : "text-slate-500"
                    }`}
                  >
                    Aperçu A4
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              <form
                onSubmit={submitDocument}
                className={`${
                  builderMobileTab === "preview" ? "hidden lg:block" : "block"
                } lg:col-span-6 h-full min-h-0 p-3.5 sm:p-5 space-y-3.5 overflow-y-auto custom-scroll text-xs lg:border-r border-slate-200 dark:border-slate-800`}
              >
                {error && <div className="p-2.5 rounded-lg bg-rose-500/15 text-rose-500 font-semibold">{error}</div>}

                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-900 space-y-2">
                  <div className="font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5" /> 1. Sélectionner une école CRM (660)
                  </div>
                  <div className="relative">
                    <input
                      value={schoolSearch}
                      onChange={(e) => setSchoolSearch(e.target.value)}
                      placeholder="Rechercher par nom, ville, gouvernorat..."
                      className="w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-xs"
                    />
                    {schoolMatches.length > 0 && (
                      <div className="absolute left-0 right-0 top-10 z-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                        {schoolMatches.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => applySchoolToBuilder(s)}
                            className="w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-bold">{s.nom}</div>
                              <div className="text-[10px] text-slate-500">
                                {s.gouvernorat} · {s.nbElevesNum} élèves · {s.vague}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-blue-600">{s.id}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500">Type</label>
                    <select
                      disabled={Boolean(editingInvoiceId)}
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as "DEVIS" | "BC" | "FACTURE")}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent disabled:opacity-60"
                    >
                      <option value="DEVIS">Devis</option>
                      <option value="BC">Bon de Commande</option>
                      <option value="FACTURE">Facture Officielle</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Date d&apos;émission</label>
                    <input
                      type="date"
                      value={dateEmission}
                      onChange={(e) => setDateEmission(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Date d&apos;échéance / validité</label>
                    <input
                      type="date"
                      value={dateEcheance}
                      onChange={(e) => setDateEcheance(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Client / École *"
                    value={clientNom}
                    onChange={(e) => setClientNom(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    placeholder="Matricule Fiscal Client (ex: 1234567/A/M/000)"
                    value={clientMf}
                    onChange={(e) => setClientMf(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                  />
                  <input
                    placeholder="Adresse Client"
                    value={clientAdresse}
                    onChange={(e) => setClientAdresse(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    placeholder="Email Client"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2">
                  <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> 2. Ajouter un Package du Catalogue (1 clic)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {packages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => insertPackageLine(pkg)}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white text-[11px] font-semibold transition"
                      >
                        + {pkg.nom} ({(pkg.prixUnitaireMillimes / 1000).toFixed(0)} DT)
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-slate-500">3. Lignes de prestations</div>
                  {lines.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 sm:gap-1.5 items-end sm:items-center p-2.5 sm:p-0 rounded-xl bg-slate-50 sm:bg-transparent dark:bg-slate-950/60 sm:dark:bg-transparent border border-slate-200/70 dark:border-slate-800 sm:border-0">
                      <div className="col-span-2 sm:col-span-5">
                        <label className="sm:hidden text-[11px] text-slate-500 block mb-0.5">Désignation</label>
                        <input
                          required
                          placeholder="Désignation"
                          value={l.designation}
                          onChange={(e) =>
                            setLines((arr) => arr.map((x, i) => (i === idx ? { ...x, designation: e.target.value } : x)))
                          }
                          className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white sm:bg-transparent dark:bg-slate-900 sm:dark:bg-transparent"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="sm:hidden text-[11px] text-slate-500 block mb-0.5">Quantité</label>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={l.quantite}
                          onChange={(e) =>
                            setLines((arr) => arr.map((x, i) => (i === idx ? { ...x, quantite: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white sm:bg-transparent dark:bg-slate-900 sm:dark:bg-transparent font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="sm:hidden text-[11px] text-slate-500 block mb-0.5">P.U. HT (DT)</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={l.prixUnitaireDinars}
                          onChange={(e) =>
                            setLines((arr) =>
                              arr.map((x, i) => (i === idx ? { ...x, prixUnitaireDinars: Number(e.target.value) } : x))
                            )
                          }
                          className="w-full px-2 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white sm:bg-transparent dark:bg-slate-900 sm:dark:bg-transparent font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="sm:hidden text-[11px] text-slate-500 block mb-0.5">TVA</label>
                        <select
                          value={l.tauxTva}
                          onChange={(e) =>
                            setLines((arr) => arr.map((x, i) => (i === idx ? { ...x, tauxTva: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 sm:px-1.5 py-2 sm:py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white sm:bg-transparent dark:bg-slate-900 sm:dark:bg-transparent"
                        >
                          <option value={19}>19%</option>
                          <option value={7}>7%</option>
                          <option value={0}>0%</option>
                        </select>
                      </div>
                      <div className="sm:col-span-1 flex justify-end sm:justify-center">
                        <button
                          type="button"
                          onClick={() => lines.length > 1 && setLines((arr) => arr.filter((_, i) => i !== idx))}
                          className="min-h-[38px] sm:min-h-0 px-2.5 sm:px-0 py-1.5 sm:py-0 rounded-lg border border-rose-200 sm:border-0 dark:border-rose-900 text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                          <span className="sm:hidden text-[11px]">Retirer</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setLines((arr) => [
                        ...arr,
                        { designation: "", quantite: 1, prixUnitaireDinars: 500, remisePct: 0, tauxTva: 19 },
                      ])
                    }
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    + Ajouter une ligne libre
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={modePaiement}
                      onChange={(e) => setModePaiement(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    {docType === "FACTURE" && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">RS (%) :</span>
                        <input
                          type="number"
                          step="0.5"
                          value={rsTaux}
                          onChange={(e) => setRsTaux(Number(e.target.value))}
                          className="w-20 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </div>
                    )}
                  </div>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exonerationTva}
                      onChange={(e) => setExonerationTva(e.target.checked)}
                    />
                    Exonération / Suspension de TVA (avec Attestation fiscale)
                  </label>
                  {exonerationTva && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        placeholder="N° Attestation Suspension TVA"
                        value={attNum}
                        onChange={(e) => setAttNum(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        type="date"
                        value={attDate}
                        onChange={(e) => setAttDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                    </div>
                  )}
                  <textarea
                    rows={2}
                    placeholder="Conditions commerciales / Notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
                  >
                    Annuler
                  </button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold">
                    {editingInvoiceId ? "Enregistrer les modifications" : `Enregistrer le ${docType}`}
                  </button>
                </div>
              </form>

              <div
                className={`${
                  builderMobileTab === "form" ? "hidden lg:block" : "block"
                } lg:col-span-6 h-full min-h-0 p-3 sm:p-5 bg-slate-100 dark:bg-slate-950 overflow-y-auto custom-scroll`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-500" /> Prévisualisation A4 Temps Réel
                  </span>
                  <span className="font-mono text-[10px]">Loi de Finances Tunisie</span>
                </div>
                <InvoicePreviewA4
                  numero={editingNumero || `${docType === "DEVIS" ? "DEV" : docType === "BC" ? "BC" : "FAC"}-2026-APERCU`}
                  type={docType}
                  statut="BROUILLON"
                  dateEmission={dateEmission}
                  dateEcheance={dateEcheance}
                  clientNom={clientNom}
                  clientMf={clientMf}
                  clientAdresse={clientAdresse}
                  clientEmail={clientEmail}
                  exonerationTva={exonerationTva}
                  attestationSuspensionNum={attNum}
                  attestationSuspensionDate={attDate}
                  applyTimbre={docType === "FACTURE"}
                  rsTaux={docType === "FACTURE" ? rsTaux : 0}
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
          </div>
        </div>
      )}

      {/* ==================== MODAL: NEW / EDIT CATALOG PACKAGE ==================== */}
      {showPkgModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={savePackage}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs"
          >
            <h2 className="text-base font-bold">
              {editingPkgId ? `Modifier le Package ${pCode}` : "Créer une Offre / Package Commercial"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                required
                disabled={Boolean(editingPkgId)}
                placeholder="Code unique (ex: EDUGO-VIP)"
                value={pCode}
                onChange={(e) => setPCode(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono uppercase disabled:opacity-60"
              />
              <select
                value={pCat}
                onChange={(e) => setPCat(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="PACK_PILOTE">Pack Pilote</option>
                <option value="LICENCE_B2B">Licence École B2B</option>
                <option value="B2B2C_0DT">Modèle 0 DT (B2B2C)</option>
                <option value="SERVICE_ONBOARDING">Service / Onboarding</option>
                <option value="OPTION">Option / Add-on</option>
              </select>
            </div>
            <input
              required
              placeholder="Nom de l'offre *"
              value={pNom}
              onChange={(e) => setPNom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-slate-500">Prix HT (TND)</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={pPrixDt}
                  onChange={(e) => setPPrixDt(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">Unité</label>
                <input
                  value={pUnite}
                  onChange={(e) => setPUnite(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">TVA (%)</label>
                <select
                  value={pTva}
                  onChange={(e) => setPTva(Number(e.target.value))}
                  className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value={19}>19%</option>
                  <option value={7}>7%</option>
                  <option value={0}>0%</option>
                </select>
              </div>
            </div>
            <textarea
              rows={3}
              placeholder="Description détaillée de ce qui est inclus..."
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
              <select
                value={pVague}
                onChange={(e) => setPVague(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="V1">Cible Vague 1</option>
                <option value="V2">Cible Vague 2</option>
                <option value="V1+V2">Vague 1 &amp; 2</option>
                <option value="TOUTES">Toutes Vagues</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPkgModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
                >
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                  {editingPkgId ? "Mettre à jour" : "Créer l'offre"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: NEW EXPENSE ==================== */}
      {showNewExpense && (
        <div
          onClick={() => setShowNewExpense(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={createExpense}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-slate-200 dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <h2 className="text-base font-bold">Ajouter une Dépense / Facture Fournisseur</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                required
                placeholder="Fournisseur *"
                value={exFournisseur}
                onChange={(e) => setExFournisseur(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                placeholder="MF Fournisseur"
                value={exMf}
                onChange={(e) => setExMf(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
              <select
                value={exCat}
                onChange={(e) => setExCat(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                {EXPENSE_CATS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <input
              required
              placeholder="Description (ex: Hébergement Vercel + Neon Postgres)"
              value={exDesc}
              onChange={(e) => setExDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div>
                <label className="text-[10px] text-slate-500">Montant HT (DT)</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={exHtDt}
                  onChange={(e) => setExHtDt(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">TVA (%)</label>
                <select
                  value={exTva}
                  onChange={(e) => setExTva(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value={19}>19%</option>
                  <option value={7}>7%</option>
                  <option value={0}>0%</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500">Timbre (DT)</label>
                <input
                  type="number"
                  step="0.001"
                  value={exTimbreDt}
                  onChange={(e) => setExTimbreDt(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">RS Fourn. (DT)</label>
                <input
                  type="number"
                  step="0.001"
                  value={exRsDt}
                  onChange={(e) => setExRsDt(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={exStatut}
                onChange={(e) => setExStatut(e.target.value as "PAYEE" | "A_PAYER")}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="PAYEE">Payée</option>
                <option value="A_PAYER">À payer</option>
              </select>
              <input
                placeholder="N° Facture fournisseur / Réf."
                value={exRef}
                onChange={(e) => setExRef(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewExpense(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                Enregistrer Dépense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: TEJ RS ==================== */}
      {rsEditInv && (
        <div
          onClick={() => setRsEditInv(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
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
              notify("Certificat RS Tej sauvegardé !");
              loadData();
            }}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-slate-200 dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <h2 className="text-base font-bold">Certificat Retenue à la Source (Tej) — {rsEditInv.numero}</h2>
            <p className="text-slate-500">
              RS calculée : <strong className="font-mono">{formatTndClient(rsEditInv.rsMontantMillimes)}</strong> ({rsEditInv.rsTaux}%)
            </p>
            <input
              placeholder="N° Certificat Tej (ex: TEJ-2026-009841)"
              value={tejInput}
              onChange={(e) => setTejInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
            <input
              placeholder="Référence virement / chèque"
              value={refPayInput}
              onChange={(e) => setRefPayInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRsEditInv(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold">
                Enregistrer Tej
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: COMPANY SETTINGS & LOGO ==================== */}
      {showSettings && settings && (
        <div
          onClick={() => setShowSettings(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveFiscalSettings}
            className="animate-modal-pop bg-white dark:bg-[#111217] border border-slate-200 dark:border-[#23252F] rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-3 text-xs shadow-2xl"
          >
            <h2 className="text-base font-bold">Paramètres Société, Logo &amp; Loi de Finances Tunisie</h2>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {settings.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={settings.logoDataUrl}
                    alt="Logo"
                    className="w-12 h-12 rounded-lg object-contain bg-white p-1 border"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-blue-600 text-white font-black flex items-center justify-center">
                    E
                  </div>
                )}
                <div>
                  <div className="font-bold">Logo société (Preview A4 + PDF + Reçus)</div>
                  <div className="text-[11px] text-slate-500">PNG ou JPG (max 500 Ko)</div>
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer">
                Importer Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setSettings({ ...settings, logoDataUrl: String(reader.result || "") });
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={settings.raisonSociale}
                onChange={(e) => setSettings({ ...settings, raisonSociale: e.target.value })}
                placeholder="Raison sociale"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                value={settings.matriculeFiscal}
                onChange={(e) => setSettings({ ...settings, matriculeFiscal: e.target.value })}
                placeholder="Matricule Fiscal"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
              <input
                value={settings.rne}
                onChange={(e) => setSettings({ ...settings, rne: e.target.value })}
                placeholder="RNE"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
              <input
                value={settings.telephone}
                onChange={(e) => setSettings({ ...settings, telephone: e.target.value })}
                placeholder="Téléphone"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                value={settings.adresse}
                onChange={(e) => setSettings({ ...settings, adresse: e.target.value })}
                placeholder="Adresse"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                value={settings.banque}
                onChange={(e) => setSettings({ ...settings, banque: e.target.value })}
                placeholder="Banque"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                value={settings.ribIban}
                onChange={(e) => setSettings({ ...settings, ribIban: e.target.value })}
                placeholder="RIB / IBAN"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
              />
              <div>
                <label className="text-[11px] text-slate-500">Timbre fiscal (millimes)</label>
                <input
                  type="number"
                  value={settings.timbreFiscalMillimes}
                  onChange={(e) => setSettings({ ...settings, timbreFiscalMillimes: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Seuil RS (millimes)</label>
                <input
                  type="number"
                  value={settings.rsSeuilMillimes}
                  onChange={(e) => setSettings({ ...settings, rsSeuilMillimes: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                Sauvegarder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
