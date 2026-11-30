import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";
import { pushAppointmentToGoogleCalendar } from "@/lib/google-calendar";

const createApptSchema = z.object({
  schoolId: z.string().min(2),
  titre: z.string().min(2),
  type: z.enum(["DEMO_VISIO", "VISITE_ECOLE", "APPEL_QUALIF", "SIGNATURE"]).default("DEMO_VISIO"),
  dateDebut: z.string(),
  dureeMin: z.number().int().min(10).max(480).default(45),
  lieuOuLien: z.string().default(""),
  contactNom: z.string().default(""),
  notes: z.string().default(""),
});

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || "all"; // all | upcoming | today | week
    const statut = searchParams.get("statut") || "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (statut) where.statut = statut;
    const now = new Date();
    if (scope === "upcoming") {
      where.dateDebut = { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()) };
      where.statut = { notIn: ["ANNULE"] };
    } else if (scope === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(start.getTime() + 86400 * 1000);
      where.dateDebut = { gte: start, lt: end };
    } else if (scope === "week") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(start.getTime() + 7 * 86400 * 1000);
      where.dateDebut = { gte: start, lt: end };
    }

    const items = await prisma.appointment.findMany({
      where,
      orderBy: { dateDebut: "asc" },
      include: {
        school: {
          select: {
            id: true,
            nom: true,
            nomArabe: true,
            segmentCible: true,
            tagProgramme: true,
            cycleSecondaire: true,
            plateformeEleve: true,
            plateformeDetail: true,
            gouvernorat: true,
            delegation: true,
            adresse: true,
            latitude: true,
            longitude: true,
            vague: true,
            stage: true,
            offreCible: true,
            montantEstimeMillimes: true,
            nbElevesNum: true,
            telephone: true,
            email: true,
            siteWeb: true,
            directeurFondateur: true,
            commentaires: true,
          },
        },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    return NextResponse.json({ error: "Erreur lecture rendez-vous" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = createApptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données rendez-vous invalides" }, { status: 400 });
    }
    const d = parsed.data;
    const dateDebut = new Date(d.dateDebut);

    const created = await prisma.appointment.create({
      data: {
        schoolId: d.schoolId,
        titre: d.titre,
        type: d.type,
        statut: "PLANIFIE",
        dateDebut,
        dureeMin: d.dureeMin,
        lieuOuLien: d.lieuOuLien,
        contactNom: d.contactNom,
        notes: d.notes,
      },
      include: { school: true },
    });

    // Auto-advance prospect on Kanban to DEMO_PLANIFIEE if still early stage
    const school = created.school;
    if (school.stage === "A_CONTACTER" || school.stage === "CONTACTE") {
      await prisma.school.update({
        where: { id: school.id },
        data: { stage: "DEMO_PLANIFIEE", probabilite: 35, prochainRappel: dateDebut },
      });
    } else {
      await prisma.school.update({
        where: { id: school.id },
        data: { prochainRappel: dateDebut },
      });
    }

    await prisma.activity.create({
      data: {
        schoolId: school.id,
        type: d.type === "VISITE_ECOLE" ? "VISITE" : "DEMO",
        titre: `RDV planifié : ${d.titre}`,
        contenu: `${d.lieuOuLien ? `Lieu/Lien : ${d.lieuOuLien}. ` : ""}${d.notes}`,
        dateRappel: dateDebut,
      },
    });

    // Automatic silent push to Google Calendar if OAuth is connected
    const gcalRes = await pushAppointmentToGoogleCalendar({
      summary: `EDUGO — ${school.nom} (${d.titre})`,
      description: `Établissement : ${school.nom} (${school.id})\nContact : ${d.contactNom || school.directeurFondateur}\nTél : ${school.telephone}\nNotes : ${d.notes}`,
      location: d.lieuOuLien || `${school.adresse}, ${school.gouvernorat}`,
      start: dateDebut,
      end: new Date(dateDebut.getTime() + d.dureeMin * 60_000),
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "APPOINTMENT_BOOKED",
      entityType: "Appointment",
      entityId: created.id,
      details: { schoolId: school.id, dateDebut: dateDebut.toISOString(), type: d.type, googleSynced: gcalRes.synced },
    });

    return NextResponse.json({ ...created, googleSynced: gcalRes.synced }, { status: 201 });
  } catch (err) {
    console.error("Create appointment error:", err);
    return NextResponse.json({ error: "Erreur réservation rendez-vous" }, { status: 500 });
  }
}
