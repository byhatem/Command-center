/**
 * Moteur Fiscal & Facturation — Conformité Loi de Finances Tunisie (TND / Millimes)
 * Tous les montants sont stockés et calculés en MILLIMES entiers (1 TND = 1 000 millimes)
 * pour garantir une précision comptable absolue sans erreurs d'arrondi flottant.
 */

export function formatTnd(millimes: number, withCurrency = true): string {
  const sign = millimes < 0 ? "-" : "";
  const abs = Math.abs(Math.round(millimes));
  const dinars = Math.floor(abs / 1000);
  const mils = abs % 1000;
  const dinarsStr = dinars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const milsStr = mils.toString().padStart(3, "0");
  return `${sign}${dinarsStr},${milsStr}${withCurrency ? " TND" : ""}`;
}

export function parseDinarsToMillimes(dinars: number): number {
  return Math.round(dinars * 1000);
}

export function validateMatriculeFiscal(mf: string): boolean {
  if (!mf.trim()) return true; // optionnel sur devis brouillon
  // Formats officiels tunisiens ex: 1234567/A/M/000 ou 1234567A/A/M/000 ou 1234567/A/P/M/000
  return /^\d{7}[A-Z]?\/[A-Z]\/[A-Z](\/[A-Z])?\/\d{3}$/i.test(mf.trim());
}

export interface InvoiceLineInput {
  designation: string;
  quantite: number;
  prixUnitaireMillimes: number;
  remisePct?: number;
  tauxTva: number;
}

export interface ComputedInvoiceTotals {
  lines: Array<
    InvoiceLineInput & {
      remisePct: number;
      totalHtMillimes: number;
      totalTvaMillimes: number;
    }
  >;
  tvaBreakdown: Array<{
    taux: number;
    baseHtMillimes: number;
    montantTvaMillimes: number;
  }>;
  totalHtMillimes: number;
  totalTvaMillimes: number;
  timbreFiscalMillimes: number;
  totalTtcMillimes: number;
  netAPayerMillimes: number;
  rsMontantMillimes: number;
  netApresRsMillimes: number;
}

export function computeInvoiceTotals(params: {
  type: "DEVIS" | "BC" | "FACTURE" | "AVOIR";
  items: InvoiceLineInput[];
  exonerationTva?: boolean;
  applyTimbre?: boolean;
  timbreFiscalMillimes?: number;
  rsTaux?: number;
  rsSeuilMillimes?: number;
}): ComputedInvoiceTotals {
  const exonerated = Boolean(params.exonerationTva);
  const tvaMap = new Map<number, { base: number; tva: number }>();

  let totalHt = 0;
  let totalTva = 0;

  const lines = params.items.map((item) => {
    const remisePct = Math.max(0, Math.min(100, Number(item.remisePct || 0)));
    const tauxEff = exonerated ? 0 : Number(item.tauxTva || 0);
    const gross = Math.round(item.quantite * item.prixUnitaireMillimes);
    const lineHt = Math.round(gross * (1 - remisePct / 100));
    const lineTva = Math.round((lineHt * tauxEff) / 100);

    totalHt += lineHt;
    totalTva += lineTva;

    const bucket = tvaMap.get(tauxEff) || { base: 0, tva: 0 };
    bucket.base += lineHt;
    bucket.tva += lineTva;
    tvaMap.set(tauxEff, bucket);

    return {
      ...item,
      remisePct,
      tauxTva: tauxEff,
      totalHtMillimes: lineHt,
      totalTvaMillimes: lineTva,
    };
  });

  // Le timbre fiscal (ex. 1,000 TND) s'applique uniquement sur les Factures (hors assiette TVA)
  const shouldApplyTimbre =
    params.type === "FACTURE" && (params.applyTimbre ?? true);
  const timbre = shouldApplyTimbre ? (params.timbreFiscalMillimes ?? 1000) : 0;

  const totalTtc = totalHt + totalTva;
  const netAPayer = totalTtc + timbre;

  // Retenue à la Source (RS) applicable dès que Net à payer >= seuil (1 000,000 TND)
  const rsSeuil = params.rsSeuilMillimes ?? 1_000_000;
  const rsTaux = Number(params.rsTaux || 0);
  const rsMontant =
    params.type === "FACTURE" && rsTaux > 0 && netAPayer >= rsSeuil
      ? Math.round((totalTtc * rsTaux) / 100)
      : 0;

  const tvaBreakdown = Array.from(tvaMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([taux, v]) => ({
      taux,
      baseHtMillimes: v.base,
      montantTvaMillimes: v.tva,
    }));

  return {
    lines,
    tvaBreakdown,
    totalHtMillimes: totalHt,
    totalTvaMillimes: totalTva,
    timbreFiscalMillimes: timbre,
    totalTtcMillimes: totalTtc,
    netAPayerMillimes: netAPayer,
    rsMontantMillimes: rsMontant,
    netApresRsMillimes: netAPayer - rsMontant,
  };
}

// Conversion exacte d'un montant en TND (millimes) en toutes lettres françaises (mention légale obligatoire en Tunisie)
const UNITS = [
  "", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf",
];
const TENS = [
  "", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt",
];

function under100(n: number): string {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t === 7 || t === 9) {
    const rem = 10 + u;
    if (t === 7 && u === 1) return "soixante et onze";
    return `${TENS[t]}-${UNITS[rem]}`;
  }
  if (u === 0) return t === 8 ? "quatre-vingts" : TENS[t];
  if (u === 1 && t !== 8) return `${TENS[t]} et un`;
  return `${TENS[t]}-${UNITS[u]}`;
}

function under1000(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  let res = "";
  if (h === 1) res = "cent";
  else if (h > 1) res = `${UNITS[h]} cent${rem === 0 ? "s" : ""}`;
  if (rem > 0) res = res ? `${res} ${under100(rem)}` : under100(rem);
  return res;
}

function intToFrench(n: number): string {
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;

  if (millions > 0) {
    parts.push(
      millions === 1 ? "un million" : `${under1000(millions)} millions`
    );
  }
  if (thousands > 0) {
    parts.push(thousands === 1 ? "mille" : `${under1000(thousands)} mille`);
  }
  if (rest > 0) {
    parts.push(under1000(rest));
  }
  return parts.join(" ");
}

export function tndToWords(millimes: number): string {
  const abs = Math.abs(Math.round(millimes));
  const dinars = Math.floor(abs / 1000);
  const mils = abs % 1000;
  const dLabel = dinars > 1 ? "dinars" : "dinar";
  const mLabel = mils > 1 ? "millimes" : "millime";
  const dWords = intToFrench(dinars);
  const sentence =
    mils > 0
      ? `${dWords} ${dLabel} et ${intToFrench(mils)} ${mLabel}`
      : `${dWords} ${dLabel} et zéro millime`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  DEVIS: "DEVIS COMMERCIAL",
  BC: "BON DE COMMANDE",
  FACTURE: "FACTURE",
  AVOIR: "FACTURE D'AVOIR",
};
