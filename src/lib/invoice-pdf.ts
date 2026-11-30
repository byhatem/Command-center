import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { DOCUMENT_TYPE_LABELS, formatTnd, tndToWords } from "./tunisia-fiscal";

interface PdfInvoiceData {
  numero: string;
  type: string;
  statut: string;
  dateEmission: Date;
  dateEcheance?: Date | null;
  sourceNumero?: string | null;
  clientNom: string;
  clientMf: string;
  clientAdresse: string;
  clientEmail: string;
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
  modePaiement: string;
  notes: string;
  items: Array<{
    designation: string;
    quantite: number;
    prixUnitaireMillimes: number;
    remisePct: number;
    tauxTva: number;
    totalHtMillimes: number;
    totalTvaMillimes: number;
  }>;
}

interface PdfCompanyData {
  raisonSociale: string;
  matriculeFiscal: string;
  rne: string;
  adresse: string;
  telephone: string;
  email: string;
  siteWeb: string;
  banque: string;
  ribIban: string;
  logoDataUrl?: string;
}

// pdf-lib StandardFonts use WinAnsi; strip/normalize non-Latin chars safely
function safePdfText(s: string): string {
  return String(s || "")
    .replace(/[\u202f\u00a0]/g, " ")
    .replace(/[–—]/g, "-")
    .replace(/[«»]/g, '"')
    .replace(/[’‘]/g, "'")
    .replace(/[^\x20-\xFF]/g, "");
}

function fmtDate(d?: Date | null): string {
  if (!d) return "—";
  const dt = new Date(d);
  return `${String(dt.getDate()).padStart(2, "0")}/${String(
    dt.getMonth() + 1
  ).padStart(2, "0")}/${dt.getFullYear()}`;
}

export async function generateTunisianInvoicePdf(
  invoice: PdfInvoiceData,
  company: PdfCompanyData
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.06, 0.1, 0.22);
  const blue = rgb(0.145, 0.388, 0.922);
  const slate = rgb(0.35, 0.42, 0.52);
  const dark = rgb(0.08, 0.12, 0.18);
  const border = rgb(0.86, 0.89, 0.93);
  const lightBg = rgb(0.96, 0.97, 0.99);

  // Top Navy accent bar
  page.drawRectangle({ x: 0, y: height - 12, width, height: 12, color: navy });

  let y = height - 48;
  let textStartX = 42;

  // Optional uploaded PNG/JPEG Company Logo
  if (company.logoDataUrl && company.logoDataUrl.startsWith("data:image/")) {
    try {
      const base64 = company.logoDataUrl.split(",")[1];
      const bytes = Uint8Array.from(Buffer.from(base64, "base64"));
      const img = company.logoDataUrl.includes("image/png")
        ? await pdf.embedPng(bytes)
        : await pdf.embedJpg(bytes);
      const scale = Math.min(48 / img.width, 48 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, { x: 42, y: height - 34 - h, width: w, height: h });
      textStartX = 42 + w + 12;
    } catch {
      // Fallback gracefully if logo is invalid
    }
  }

  // Left: Company Identity (Mentions légales vendeur)
  page.drawText(safePdfText(company.raisonSociale), {
    x: textStartX,
    y,
    size: 16,
    font: bold,
    color: navy,
  });
  y -= 16;
  const sellerLines = [
    `MF : ${company.matriculeFiscal}  |  RNE : ${company.rne}`,
    company.adresse,
    `Tel : ${company.telephone}  |  ${company.email}`,
    `${company.banque}  |  RIB : ${company.ribIban}`,
  ];
  for (const line of sellerLines) {
    page.drawText(safePdfText(line), { x: textStartX, y, size: 8.5, font, color: slate });
    y -= 12;
  }

  // Right: Document Badge & Sequential Number
  const docTitle = DOCUMENT_TYPE_LABELS[invoice.type] || invoice.type;
  page.drawRectangle({
    x: width - 230,
    y: height - 108,
    width: 188,
    height: 74,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText(safePdfText(docTitle), {
    x: width - 218,
    y: height - 54,
    size: 11,
    font: bold,
    color: blue,
  });
  page.drawText(safePdfText(`N° ${invoice.numero}`), {
    x: width - 218,
    y: height - 70,
    size: 12,
    font: bold,
    color: navy,
  });
  page.drawText(safePdfText(`Date d'emission : ${fmtDate(invoice.dateEmission)}`), {
    x: width - 218,
    y: height - 85,
    size: 8.5,
    font,
    color: slate,
  });
  if (invoice.dateEcheance) {
    page.drawText(safePdfText(`Echeance : ${fmtDate(invoice.dateEcheance)}`), {
      x: width - 218,
      y: height - 98,
      size: 8.5,
      font,
      color: slate,
    });
  }

  // Client Box
  const clientBoxY = height - 196;
  page.drawRectangle({
    x: 42,
    y: clientBoxY,
    width: width - 84,
    height: 70,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText("CLIENT / ETABLISSEMENT", {
    x: 54,
    y: clientBoxY + 54,
    size: 8,
    font: bold,
    color: blue,
  });
  page.drawText(safePdfText(invoice.clientNom), {
    x: 54,
    y: clientBoxY + 38,
    size: 11,
    font: bold,
    color: dark,
  });
  page.drawText(
    safePdfText(
      `Matricule Fiscal : ${invoice.clientMf || "Non communique"}   |   Email : ${
        invoice.clientEmail || "-"
      }`
    ),
    { x: 54, y: clientBoxY + 23, size: 8.5, font, color: slate }
  );
  page.drawText(safePdfText(`Adresse : ${invoice.clientAdresse || "-"}`), {
    x: 54,
    y: clientBoxY + 10,
    size: 8.5,
    font,
    color: slate,
  });

  if (invoice.sourceNumero) {
    page.drawText(
      safePdfText(`Reference document d'origine : ${invoice.sourceNumero}`),
      { x: 42, y: clientBoxY - 14, size: 8.5, font: bold, color: slate }
    );
  }

  // Items Table Header
  let ty = clientBoxY - 34;
  page.drawRectangle({
    x: 42,
    y: ty - 4,
    width: width - 84,
    height: 22,
    color: navy,
  });
  const cols = [
    { label: "Designation", x: 50 },
    { label: "Qte", x: 300 },
    { label: "P.U. HT", x: 342 },
    { label: "Rem.", x: 412 },
    { label: "TVA", x: 452 },
    { label: "Total HT (TND)", x: 486 },
  ];
  for (const c of cols) {
    page.drawText(c.label, {
      x: c.x,
      y: ty + 3,
      size: 8.5,
      font: bold,
      color: rgb(1, 1, 1),
    });
  }

  ty -= 20;
  for (const item of invoice.items) {
    const desc = safePdfText(item.designation).slice(0, 56);
    page.drawText(desc, { x: 50, y: ty, size: 8.5, font, color: dark });
    page.drawText(String(item.quantite), { x: 300, y: ty, size: 8.5, font, color: dark });
    page.drawText(safePdfText(formatTnd(item.prixUnitaireMillimes, false)), {
      x: 342,
      y: ty,
      size: 8.5,
      font,
      color: dark,
    });
    page.drawText(`${item.remisePct}%`, { x: 412, y: ty, size: 8.5, font, color: slate });
    page.drawText(`${item.tauxTva}%`, { x: 452, y: ty, size: 8.5, font, color: slate });
    page.drawText(safePdfText(formatTnd(item.totalHtMillimes, false)), {
      x: 486,
      y: ty,
      size: 8.5,
      font: bold,
      color: dark,
    });
    ty -= 8;
    page.drawLine({
      start: { x: 42, y: ty },
      end: { x: width - 42, y: ty },
      thickness: 0.5,
      color: border,
    });
    ty -= 14;
  }

  // Totals Block (Right) + TVA Suspension / RS Block (Left)
  const blockTop = Math.min(ty - 12, 340);

  // Left: Payment mode & Tunisian Fiscal Notes
  let ly = blockTop;
  page.drawText("MODALITES & MENTIONS FISCALES", {
    x: 42,
    y: ly,
    size: 8.5,
    font: bold,
    color: blue,
  });
  ly -= 14;
  page.drawText(safePdfText(`Mode de reglement : ${invoice.modePaiement}`), {
    x: 42,
    y: ly,
    size: 8.5,
    font,
    color: dark,
  });
  ly -= 13;
  if (invoice.exonerationTva) {
    page.drawText(
      safePdfText(
        `Vente en suspension de TVA - Attestation N° ${invoice.attestationSuspensionNum || "N/A"} du ${
          invoice.attestationSuspensionDate || "N/A"
        }`
      ),
      { x: 42, y: ly, size: 8, font: bold, color: navy }
    );
    ly -= 13;
  }
  if (invoice.rsMontantMillimes > 0) {
    page.drawText(
      safePdfText(
        `Retenue a la source (${invoice.rsTaux}%) : ${formatTnd(
          invoice.rsMontantMillimes
        )} (Certificat Tej requis)`
      ),
      { x: 42, y: ly, size: 8, font, color: slate }
    );
    ly -= 13;
  }
  if (invoice.notes) {
    page.drawText(safePdfText(`Notes : ${invoice.notes.slice(0, 85)}`), {
      x: 42,
      y: ly,
      size: 8,
      font,
      color: slate,
    });
  }

  // Right: Totals summary
  const tx = width - 240;
  let ry = blockTop;
  const rows: Array<[string, string, boolean]> = [
    ["Total Hors Taxes (HT)", formatTnd(invoice.totalHtMillimes), false],
    ["Total TVA", formatTnd(invoice.totalTvaMillimes), false],
    ["Total TTC", formatTnd(invoice.totalTtcMillimes), false],
  ];
  if (invoice.timbreFiscalMillimes > 0) {
    rows.push(["Droit de Timbre Fiscal", formatTnd(invoice.timbreFiscalMillimes), false]);
  }
  rows.push(["NET A PAYER (TND)", formatTnd(invoice.netAPayerMillimes), true]);

  for (const [label, val, isTotal] of rows) {
    if (isTotal) {
      page.drawRectangle({
        x: tx - 8,
        y: ry - 6,
        width: 206,
        height: 22,
        color: navy,
      });
      page.drawText(safePdfText(label), {
        x: tx,
        y: ry + 1,
        size: 9.5,
        font: bold,
        color: rgb(1, 1, 1),
      });
      page.drawText(safePdfText(val), {
        x: width - 125,
        y: ry + 1,
        size: 9.5,
        font: bold,
        color: rgb(1, 1, 1),
      });
      ry -= 26;
    } else {
      page.drawText(safePdfText(label), { x: tx, y: ry, size: 8.5, font, color: slate });
      page.drawText(safePdfText(val), {
        x: width - 125,
        y: ry,
        size: 8.5,
        font: bold,
        color: dark,
      });
      ry -= 16;
    }
  }

  // Mandatory Legal Sentence in Words (Arrêté en toutes lettres)
  const wordsY = Math.min(ry, ly) - 24;
  page.drawRectangle({
    x: 42,
    y: wordsY - 12,
    width: width - 84,
    height: 36,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });
  const docRef =
    invoice.type === "DEVIS"
      ? "le present devis"
      : invoice.type === "BC"
      ? "le present bon de commande"
      : invoice.type === "AVOIR"
      ? "la presente facture d'avoir"
      : "la presente facture";
  page.drawText(safePdfText(`Arretee ${docRef} a la somme de :`), {
    x: 52,
    y: wordsY + 10,
    size: 8.5,
    font,
    color: slate,
  });
  page.drawText(safePdfText(tndToWords(invoice.netAPayerMillimes)), {
    x: 52,
    y: wordsY - 3,
    size: 9.5,
    font: bold,
    color: navy,
  });

  // Signature & Footer
  page.drawText("Cachet et Signature", {
    x: width - 150,
    y: 92,
    size: 8.5,
    font: bold,
    color: slate,
  });
  page.drawLine({
    start: { x: 42, y: 44 },
    end: { x: width - 42, y: 44 },
    thickness: 0.6,
    color: border,
  });
  page.drawText(
    safePdfText(
      `${company.raisonSociale} - MF : ${company.matriculeFiscal} - RNE : ${company.rne} - Conforme Loi de Finances Tunisie`
    ),
    { x: 42, y: 28, size: 7.5, font, color: slate }
  );

  return pdf.save();
}
