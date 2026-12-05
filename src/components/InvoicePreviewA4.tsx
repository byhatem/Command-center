"use client";

import {
  DOCUMENT_TYPE_LABELS,
  computeInvoiceTotals,
  formatTnd,
  tndToWords,
  type InvoiceLineInput,
} from "@/lib/tunisia-fiscal";

interface PreviewCompany {
  raisonSociale: string;
  matriculeFiscal: string;
  rne: string;
  adresse: string;
  telephone: string;
  email: string;
  banque: string;
  ribIban: string;
  logoDataUrl?: string;
}

interface PreviewProps {
  numero: string;
  type: "DEVIS" | "BC" | "FACTURE" | "AVOIR";
  statut?: string;
  dateEmission?: string;
  dateEcheance?: string | null;
  sourceNumero?: string | null;
  clientNom: string;
  clientMf: string;
  clientAdresse: string;
  clientEmail: string;
  exonerationTva: boolean;
  attestationSuspensionNum?: string;
  attestationSuspensionDate?: string;
  applyTimbre?: boolean;
  timbreFiscalMillimes?: number;
  rsTaux: number;
  rsSeuilMillimes?: number;
  modePaiement: string;
  notes?: string;
  items: InvoiceLineInput[];
  company: PreviewCompany | null;
}

export default function InvoicePreviewA4(props: PreviewProps) {
  const totals = computeInvoiceTotals({
    type: props.type,
    items: props.items,
    exonerationTva: props.exonerationTva,
    applyTimbre: props.applyTimbre ?? props.type === "FACTURE",
    timbreFiscalMillimes: props.timbreFiscalMillimes ?? 1000,
    rsTaux: props.rsTaux,
    rsSeuilMillimes: props.rsSeuilMillimes ?? 1_000_000,
  });

  const docTitle = DOCUMENT_TYPE_LABELS[props.type] || props.type;
  const docRef =
    props.type === "DEVIS"
      ? "le présent devis"
      : props.type === "BC"
      ? "le présent bon de commande"
      : props.type === "AVOIR"
      ? "la présente facture d'avoir"
      : "la présente facture";
  const dt = props.dateEmission ? new Date(props.dateEmission) : new Date();

  return (
    <div className="bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 overflow-hidden text-xs sm:text-[11px] leading-relaxed select-text">
      {/* Top Navy Bar */}
      <div className="h-2.5 bg-[#0f172a]" />

      <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5">
        {/* Header: Seller + Document Box */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
            {props.company?.logoDataUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={props.company.logoDataUrl}
                alt="Logo"
                className="w-10 h-10 sm:w-11 sm:h-11 object-contain rounded border border-slate-200 p-0.5 shrink-0"
              />
            )}
            <div className="space-y-0.5 min-w-0 break-words">
              <div className="text-sm sm:text-base font-black text-[#0f172a]">
                {props.company?.raisonSociale || "EDUGO EdTech SARL"}
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                MF : {props.company?.matriculeFiscal || "—"} · RNE : {props.company?.rne || "—"}
              </div>
              <div className="text-[10px] text-slate-500">{props.company?.adresse}</div>
              <div className="text-[10px] text-slate-500">
                Tél : {props.company?.telephone} · {props.company?.email}
              </div>
              <div className="text-[10px] text-slate-500 font-mono break-all sm:break-normal">
                {props.company?.banque} · RIB : {props.company?.ribIban}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 w-full sm:w-auto sm:min-w-[185px] shrink-0 space-y-0.5">
            <div className="text-[10px] font-extrabold text-blue-600 uppercase tracking-wide">
              {docTitle}
            </div>
            <div className="text-sm font-black font-mono text-[#0f172a]">
              N° {props.numero || "APERÇU"}
            </div>
            <div className="text-[10px] text-slate-500">
              Date : {dt.toLocaleDateString("fr-FR")}
            </div>
            {props.dateEcheance && (
              <div className="text-[10px] text-slate-500">
                Échéance : {new Date(props.dateEcheance).toLocaleDateString("fr-FR")}
              </div>
            )}
            {props.statut && (
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold text-[9px]">
                {props.statut}
              </span>
            )}
          </div>
        </div>

        {/* Client Box */}
        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
          <div className="text-[9px] font-extrabold text-blue-600 uppercase tracking-wider">
            Client / Établissement
          </div>
          <div className="text-xs font-bold text-slate-900">
            {props.clientNom || "Sélectionnez ou saisissez un établissement..."}
          </div>
          <div className="text-[11px] sm:text-[10px] text-slate-600 font-mono break-words">
            Matricule Fiscal : {props.clientMf || "Non communiqué"} · Email : {props.clientEmail || "—"}
          </div>
          <div className="text-[11px] sm:text-[10px] text-slate-600 break-words">
            Adresse : {props.clientAdresse || "—"}
          </div>
          {props.sourceNumero && (
            <div className="text-[10px] font-semibold text-slate-500 pt-1">
              Réf. document d&apos;origine : {props.sourceNumero}
            </div>
          )}
        </div>

        {/* Lines: Mobile Stacked Summary (< sm) */}
        <div className="sm:hidden border border-slate-200 rounded-lg divide-y divide-slate-200 bg-slate-50/40">
          {totals.lines.map((l, idx) => (
            <div key={idx} className="p-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="font-semibold text-slate-900 text-xs break-words">{l.designation || "—"}</div>
                <div className="text-[11px] font-mono text-slate-600">
                  {l.quantite} × {formatTnd(l.prixUnitaireMillimes, false)} TND
                  {l.remisePct > 0 ? ` · Rem. ${l.remisePct}%` : ""} · TVA {l.tauxTva}%
                </div>
              </div>
              <div className="font-mono font-bold text-xs text-slate-900 shrink-0 text-right">
                {formatTnd(l.totalHtMillimes, false)}
                <div className="text-[9px] font-normal text-slate-500">TND HT</div>
              </div>
            </div>
          ))}
        </div>

        {/* Lines Table (sm+) */}
        <div className="hidden sm:block border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full min-w-[460px] text-left border-collapse">
            <thead>
              <tr className="bg-[#0f172a] text-white text-[10px]">
                <th className="py-2 px-2.5">Désignation</th>
                <th className="py-2 px-2 text-right">Qté</th>
                <th className="py-2 px-2 text-right">P.U. HT</th>
                <th className="py-2 px-2 text-right">Rem.</th>
                <th className="py-2 px-2 text-right">TVA</th>
                <th className="py-2 px-2.5 text-right">Total HT (TND)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[10.5px]">
              {totals.lines.map((l, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-2.5 font-medium">{l.designation || "—"}</td>
                  <td className="py-2 px-2 text-right font-mono">{l.quantite}</td>
                  <td className="py-2 px-2 text-right font-mono">
                    {formatTnd(l.prixUnitaireMillimes, false)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-500">{l.remisePct}%</td>
                  <td className="py-2 px-2 text-right font-mono text-slate-500">{l.tauxTva}%</td>
                  <td className="py-2 px-2.5 text-right font-mono font-bold">
                    {formatTnd(l.totalHtMillimes, false)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bottom Grid: Legal notes + Totals */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-7 space-y-1.5 text-[10px] order-2 sm:order-1">
            <div className="font-bold text-blue-600 uppercase">Modalités &amp; Mentions Fiscales</div>
            <div>
              Mode de règlement : <strong>{props.modePaiement}</strong>
            </div>
            {totals.tvaBreakdown.length > 0 && (
              <div className="pt-1 space-y-0.5 text-slate-600 font-mono">
                {totals.tvaBreakdown.map((b) => (
                  <div key={b.taux}>
                    Base TVA {b.taux}% : {formatTnd(b.baseHtMillimes)} → TVA :{" "}
                    {formatTnd(b.montantTvaMillimes)}
                  </div>
                ))}
              </div>
            )}
            {props.exonerationTva && (
              <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                Vente en suspension de TVA — Attestation N° {props.attestationSuspensionNum || "—"} du{" "}
                {props.attestationSuspensionDate || "—"}
              </div>
            )}
            {totals.rsMontantMillimes > 0 && (
              <div className="text-slate-600">
                Retenue à la source ({props.rsTaux}%) :{" "}
                <strong className="font-mono">{formatTnd(totals.rsMontantMillimes)}</strong> (Certificat
                Tej requis — Net viré : <strong className="font-mono">{formatTnd(totals.netApresRsMillimes)}</strong>)
              </div>
            )}
            {props.notes && <div className="text-slate-500 italic">{props.notes}</div>}
          </div>

          <div className="sm:col-span-5 space-y-1.5 font-mono text-[10.5px] order-1 sm:order-2">
            <div className="flex justify-between text-slate-600">
              <span>Total HT</span>
              <span className="font-semibold text-slate-900">{formatTnd(totals.totalHtMillimes)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total TVA</span>
              <span className="font-semibold text-slate-900">{formatTnd(totals.totalTvaMillimes)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total TTC</span>
              <span className="font-semibold text-slate-900">{formatTnd(totals.totalTtcMillimes)}</span>
            </div>
            {totals.timbreFiscalMillimes > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Droit de Timbre</span>
                <span className="font-semibold text-slate-900">
                  {formatTnd(totals.timbreFiscalMillimes)}
                </span>
              </div>
            )}
            <div className="flex justify-between p-2 rounded-lg bg-[#0f172a] text-white font-bold text-xs mt-1">
              <span>NET À PAYER</span>
              <span>{formatTnd(totals.netAPayerMillimes)}</span>
            </div>
          </div>
        </div>

        {/* Mandatory Legal Sentence in Words */}
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-[10px] text-slate-500">Arrêtée {docRef} à la somme de :</div>
          <div className="font-bold text-[#0f172a] text-xs mt-0.5">
            {tndToWords(totals.netAPayerMillimes)}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[9.5px] text-slate-400">
          <span>
            {props.company?.raisonSociale || "EDUGO"} · MF {props.company?.matriculeFiscal} · Conforme Loi
            de Finances Tunisie
          </span>
          <span className="font-semibold text-slate-500">Cachet &amp; Signature</span>
        </div>
      </div>
    </div>
  );
}
