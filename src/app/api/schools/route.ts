import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { textMatch } from "@/lib/db-search";
import { logAudit, requireUser } from "@/lib/security";

const GOV_COORDS: Record<string, [number, number, string]> = {
  Tunis: [36.8065, 10.1815, "Grand Tunis"],
  Ariana: [36.8665, 10.1647, "Grand Tunis"],
  "Ben Arous": [36.7531, 10.2189, "Grand Tunis"],
  Manouba: [36.808, 10.0972, "Grand Tunis"],
  Nabeul: [36.4561, 10.7376, "Cap Bon"],
  Zaghouan: [36.4029, 10.1429, "Nord & Nord-Ouest"],
  Bizerte: [37.2744, 9.8739, "Nord & Nord-Ouest"],
  Béja: [36.7256, 9.1817, "Nord & Nord-Ouest"],
  Jendouba: [36.5011, 8.7802, "Nord & Nord-Ouest"],
  "Le Kef": [36.1742, 8.7049, "Nord & Nord-Ouest"],
  Siliana: [36.0849, 9.3708, "Nord & Nord-Ouest"],
  Sousse: [35.8256, 10.6369, "Sahel"],
  Monastir: [35.7643, 10.8113, "Sahel"],
  Mahdia: [35.5047, 11.0622, "Sahel"],
  Sfax: [34.7406, 10.7603, "Sfax"],
  Kairouan: [35.6781, 10.0963, "Centre & Sud"],
  Kasserine: [35.1676, 8.8365, "Centre & Sud"],
  "Sidi Bouzid": [35.0382, 9.4849, "Centre & Sud"],
  Gabès: [33.8815, 10.0982, "Centre & Sud"],
  Médenine: [33.3549, 10.5055, "Centre & Sud"],
  Tataouine: [32.9297, 10.4518, "Centre & Sud"],
  Gafsa: [34.425, 8.7842, "Centre & Sud"],
  Tozeur: [33.9197, 8.1335, "Centre & Sud"],
  Kébili: [33.7044, 8.969, "Centre & Sud"],
};

const createSchoolSchema = z.object({
  nom: z.string().min(2),
  nomArabe: z.string().default("Non communiqué"),
  gouvernorat: z.string().default("Tunis"),
  delegation: z.string().default(""),
  adresse: z.string().default("Non communiqué"),
  cycleSecondaire: z.enum(["Collège & Lycée", "Lycée", "Collège"]).default("Collège & Lycée"),
  tagProgramme: z.enum(["CNP", "CNP + International", "International"]).default("CNP"),
  vague: z.enum(["V1", "V2", "V3"]).default("V1"),
  directeurFondateur: z.string().default("Non communiqué"),
  telephone: z.string().default("Non communiqué"),
  email: z.string().default("Non communiqué"),
  siteWeb: z.string().default("Non communiqué"),
  plateformeDetail: z.string().default("Non communiqué"),
  nbElevesNum: z.number().int().min(10).max(20000).default(250),
  prioriteProspection: z.enum(["Haute", "Moyenne", "Secondaire"]).default("Haute"),
});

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
        { nom: textMatch(q) },
        { nomArabe: textMatch(q) },
        { gouvernorat: textMatch(q) },
        { delegation: textMatch(q) },
        { directeurFondateur: textMatch(q) },
        { plateformeDetail: textMatch(q) },
        { id: textMatch(q) },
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

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = createSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Fiche établissement invalide" }, { status: 400 });
    }
    const d = parsed.data;
    const last = await prisma.school.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    let nextNum = 661;
    if (last && last.id.startsWith("PR-")) {
      const n = parseInt(last.id.slice(3), 10);
      if (!Number.isNaN(n)) nextNum = n + 1;
    }
    const id = `PR-${String(nextNum).padStart(3, "0")}`;
    const [lat, lon, region] = GOV_COORDS[d.gouvernorat] || [36.8065, 10.1815, "Grand Tunis"];
    const segmentCible =
      d.tagProgramme === "International"
        ? "Hors CNP (International)"
        : d.vague === "V1"
        ? "Cible Prioritaire"
        : "Cible Expansion";
    const hasPlat =
      d.plateformeDetail && !d.plateformeDetail.toLowerCase().startsWith("non communiqué");

    const created = await prisma.school.create({
      data: {
        id,
        nom: d.nom,
        nomArabe: d.nomArabe,
        segmentCible,
        vague: d.vague,
        tagProgramme: d.tagProgramme,
        cycleSecondaire: d.cycleSecondaire,
        plateformeEleve: hasPlat ? "Oui" : "Non identifiée",
        plateformeDetail: d.plateformeDetail,
        region,
        gouvernorat: d.gouvernorat,
        delegation: d.delegation || d.gouvernorat,
        villeQuartier: d.delegation || d.gouvernorat,
        adresse: d.adresse,
        latitude: lat,
        longitude: lon,
        telephone: d.telephone,
        email: d.email,
        siteWeb: d.siteWeb,
        directeurFondateur: d.directeurFondateur,
        nbElevesNum: d.nbElevesNum,
        prioriteProspection: d.prioriteProspection,
        offreCible: d.vague === "V2" ? "B2B2C_0DT" : "B2B",
        montantEstimeMillimes: d.nbElevesNum * 45 * 1000,
        sources: "Ajout manuel Command Center",
      },
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SCHOOL_CREATED",
      entityType: "School",
      entityId: created.id,
      details: { nom: created.nom, gouvernorat: created.gouvernorat },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Create school error:", err);
    return NextResponse.json({ error: "Erreur création école" }, { status: 500 });
  }
}
