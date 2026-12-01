import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { textMatch } from "@/lib/db-search";
import { requireUser } from "@/lib/security";

export async function GET(req: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (!q) return NextResponse.json({ schools: [], invoices: [], appointments: [], tasks: [] });

    const [schools, invoices, appointments, tasks] = await Promise.all([
      prisma.school.findMany({
        where: {
          OR: [
            { nom: textMatch(q) },
            { nomArabe: textMatch(q) },
            { gouvernorat: textMatch(q) },
            { delegation: textMatch(q) },
            { id: textMatch(q) },
          ],
        },
        take: 6,
        select: { id: true, nom: true, gouvernorat: true, delegation: true, vague: true },
      }),
      prisma.invoice.findMany({
        where: {
          OR: [{ numero: textMatch(q) }, { clientNom: textMatch(q) }, { clientMf: textMatch(q) }],
        },
        take: 5,
        select: { id: true, numero: true, type: true, statut: true, clientNom: true, netAPayerMillimes: true },
      }),
      prisma.appointment.findMany({
        where: {
          OR: [{ titre: textMatch(q) }, { school: { nom: textMatch(q) } }],
        },
        take: 4,
        include: { school: { select: { nom: true } } },
      }),
      prisma.projectTask.findMany({
        where: {
          OR: [{ titre: textMatch(q) }, { epic: textMatch(q) }, { assignee: textMatch(q) }],
        },
        take: 4,
        select: { id: true, titre: true, epic: true, priorite: true, statut: true },
      }),
    ]);

    return NextResponse.json({ schools, invoices, appointments, tasks });
  } catch {
    return NextResponse.json({ error: "Erreur recherche globale" }, { status: 500 });
  }
}
