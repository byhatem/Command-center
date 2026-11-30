import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";
import { generateTunisianInvoicePdf } from "@/lib/invoice-pdf";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser(["FINANCE_COMPTA", "COMMERCIAL"]);
    const { id } = await context.params;
    const [inv, settings] = await Promise.all([
      prisma.invoice.findUnique({
        where: { id },
        include: { items: { orderBy: { orderIndex: "asc" } } },
      }),
      prisma.companySettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!inv || !settings) {
      return NextResponse.json({ error: "Document introuvable" }, { status: 404 });
    }

    const pdfBytes = await generateTunisianInvoicePdf(inv, settings);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${inv.numero}.pdf"`,
        "Cache-Control": inv.locked ? "private, max-age=3600" : "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Erreur génération PDF" }, { status: 500 });
  }
}
