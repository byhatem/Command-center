import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const vague = searchParams.get("vague") || "";
    const segment = searchParams.get("segment") || "";
    const stage = searchParams.get("stage") || "";
    const gov = searchParams.get("gov") || "";
    const plat = searchParams.get("plat") || "";
    const prio = searchParams.get("prio") || "";
    const limit = Math.min(700, Math.max(10, parseInt(searchParams.get("limit") || "50", 10)));
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (vague) where.vague = vague;
    if (segment) where.segmentCible = segment;
    if (stage) where.stage = stage;
    if (gov) where.gouvernorat = gov;
    if (plat === "Oui") where.plateformeEleve = "Oui";
    if (plat === "Non") where.plateformeEleve = { not: "Oui" };
    if (prio) where.prioriteProspection = prio;
    if (q) {
      where.OR = [
        { nom: { contains: q } },
        { nomArabe: { contains: q } },
        { gouvernorat: { contains: q } },
        { delegation: { contains: q } },
        { directeurFondateur: { contains: q } },
        { plateformeDetail: { contains: q } },
        { id: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.school.count({ where }),
      prisma.school.findMany({
        where,
        orderBy: [{ vague: "asc" }, { prioriteProspection: "asc" }, { nom: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: { select: { contacts: true, activities: true, invoices: true } },
        },
      }),
    ]);

    return NextResponse.json({ total, page, limit, items });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    return NextResponse.json({ error: "Erreur lecture prospects" }, { status: 500 });
  }
}
