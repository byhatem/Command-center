import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

function xmlEsc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMillimesDecimal(m: number): string {
  return (m / 1000).toFixed(3);
}

/**
 * Export structuré au format TEIF (Tunisie TradeNet / El Fatoora)
 * Prêt pour signature électronique TunTrust / ANCE et dépôt TTN.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { id } = await context.params;
    const [inv, company] = await Promise.all([
      prisma.invoice.findUnique({
        where: { id },
        include: { items: { orderBy: { orderIndex: "asc" } } },
      }),
      prisma.companySettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!inv || !company) {
      return NextResponse.json({ error: "Facture introuvable" }, { status: 404 });
    }

    const typeCode = inv.type === "AVOIR" ? "I-12" : "I-11";
    const dateStr = new Date(inv.dateEmission).toISOString().slice(0, 10).replace(/-/g, "");

    const itemsXml = inv.items
      .map(
        (it, idx) => `    <Lin>
      <ItemIdentifier>${idx + 1}</ItemIdentifier>
      <LinImd lang="fr">
        <ItemDescription>${xmlEsc(it.designation)}</ItemDescription>
      </LinImd>
      <LinQty>
        <Quantity measurementUnit="UNIT">${it.quantite}</Quantity>
      </LinQty>
      <LinTax>
        <TaxTypeName code="I-1602">TVA</TaxTypeName>
        <TaxDetails><TaxRate>${it.tauxTva}</TaxRate></TaxDetails>
      </LinTax>
      <LinMoa>
        <MoaDetails><Moa amountTypeCode="I-183" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(it.prixUnitaireMillimes)}</Amount></Moa></MoaDetails>
        <MoaDetails><Moa amountTypeCode="I-171" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(it.totalHtMillimes)}</Amount></Moa></MoaDetails>
      </LinMoa>
    </Lin>`
      )
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<TEIF controlingAgency="TTN" version="1.8.8">
  <InvoiceHeader>
    <MessageSenderIdentifier type="I-01">${xmlEsc(company.matriculeFiscal)}</MessageSenderIdentifier>
    <MessageRecieverIdentifier type="I-01">${xmlEsc(inv.clientMf || "0000000/N/C/000")}</MessageRecieverIdentifier>
  </InvoiceHeader>
  <InvoiceBody>
    <Bgm>
      <DocumentIdentifier>${xmlEsc(inv.numero)}</DocumentIdentifier>
      <DocumentType code="${typeCode}">${xmlEsc(inv.type)}</DocumentType>
    </Bgm>
    <Dtm>
      <DateText format="yyyyMMdd" functionCode="I-31">${dateStr}</DateText>
    </Dtm>
    <PartnerSection>
      <PartnerDetails functionCode="I-62">
        <Nad>
          <PartnerIdentifier type="I-01">${xmlEsc(company.matriculeFiscal)}</PartnerIdentifier>
          <PartnerName nameType="Qualification">${xmlEsc(company.raisonSociale)}</PartnerName>
          <PartnerAdresses lang="fr"><AdressDescription>${xmlEsc(company.adresse)}</AdressDescription></PartnerAdresses>
        </Nad>
        <RffSection><Reference refID="I-815">${xmlEsc(company.rne)}</Reference></RffSection>
      </PartnerDetails>
      <PartnerDetails functionCode="I-64">
        <Nad>
          <PartnerIdentifier type="I-01">${xmlEsc(inv.clientMf || "0000000/N/C/000")}</PartnerIdentifier>
          <PartnerName nameType="Qualification">${xmlEsc(inv.clientNom)}</PartnerName>
          <PartnerAdresses lang="fr"><AdressDescription>${xmlEsc(inv.clientAdresse)}</AdressDescription></PartnerAdresses>
        </Nad>
      </PartnerDetails>
    </PartnerSection>
    <LinSection>
${itemsXml}
    </LinSection>
    <InvoiceMoa>
      <AmountDetails><Moa amountTypeCode="I-176" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(inv.totalHtMillimes)}</Amount></Moa></AmountDetails>
      <AmountDetails><Moa amountTypeCode="I-178" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(inv.totalTvaMillimes)}</Amount></Moa></AmountDetails>
      <AmountDetails><Moa amountTypeCode="I-180" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(inv.netAPayerMillimes)}</Amount></Moa></AmountDetails>
    </InvoiceMoa>
    <InvoiceTax>
      <InvoiceTaxDetails>
        <Tax><TaxTypeName code="I-1601">Droit de Timbre</TaxTypeName></Tax>
        <AmountDetails><Moa amountTypeCode="I-178" currencyCodeList="ISO_4217"><Amount currencyIdentifier="TND">${fmtMillimesDecimal(inv.timbreFiscalMillimes)}</Amount></Moa></AmountDetails>
      </InvoiceTaxDetails>
    </InvoiceTax>
  </InvoiceBody>
</TEIF>
`;

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${inv.numero}_TEIF.xml"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Erreur export TEIF XML" }, { status: 500 });
  }
}
