import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";

function toIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escIcs(s: string): string {
  return String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser();
    const { id } = await context.params;
    const appt = await prisma.appointment.findUnique({
      where: { id },
      include: { school: true },
    });
    if (!appt) return NextResponse.json({ error: "RDV introuvable" }, { status: 404 });

    const start = new Date(appt.dateDebut);
    const end = new Date(start.getTime() + appt.dureeMin * 60_000);
    const location = appt.lieuOuLien || `${appt.school.adresse} (${appt.school.gouvernorat})`;
    const summary = `EDUGO RDV — ${appt.school.nom} (${appt.titre})`;
    const description = `Établissement : ${appt.school.nom}\nContact : ${
      appt.contactNom || appt.school.directeurFondateur
    }\nTél : ${appt.school.telephone}\nNotes : ${appt.notes}`;

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//EDUGO Command Center//RDV//FR",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${appt.id}@edugo.tn`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(start)}`,
      `DTEND:${toIcsDate(end)}`,
      `SUMMARY:${escIcs(summary)}`,
      `LOCATION:${escIcs(location)}`,
      `DESCRIPTION:${escIcs(description)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="edugo-rdv-${appt.school.id}.ics"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Erreur export calendrier" }, { status: 500 });
  }
}
