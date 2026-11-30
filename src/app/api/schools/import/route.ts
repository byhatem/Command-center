import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit, requireUser } from "@/lib/security";

const rowSchema = z.object({
  id: z.string().optional(),
  nom: z.string().min(2),
  gouvernorat: z.string().optional(),
  delegation: z.string().optional(),
  directeurFondateur: z.string().optional(),
  telephone: z.string().optional(),
  email: z.string().optional(),
  matriculeFiscalClient: z.string().optional(),
  vague: z.enum(["V1", "V2", "V3"]).optional(),
  nbElevesNum: z.number().int().min(10).max(20000).optional(),
});

const importSchema = z.object({
  rows: z.array(rowSchema).min(1).max(1000),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser(["COMMERCIAL", "PROJET_TECH"]);
    const body = await req.json();
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Format CSV invalide", details: parsed.error.flatten() }, { status: 400 });
    }

    let updated = 0;
    let created = 0;
    let skipped = 0;

    const last = await prisma.school.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    let nextNum = 661;
    if (last && last.id.startsWith("PR-")) {
      const n = parseInt(last.id.slice(3), 10);
      if (!Number.isNaN(n)) nextNum = n + 1;
    }

    for (const r of parsed.data.rows) {
      const existing = r.id
        ? await prisma.school.findUnique({ where: { id: r.id.trim() } })
        : await prisma.school.findFirst({ where: { nom: r.nom.trim() } });

      if (existing) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const patch: any = {};
        if (r.telephone && r.telephone.trim()) patch.telephone = r.telephone.trim();
        if (r.email && r.email.trim()) patch.email = r.email.trim();
        if (r.directeurFondateur && r.directeurFondateur.trim()) patch.directeurFondateur = r.directeurFondateur.trim();
        if (r.matriculeFiscalClient && r.matriculeFiscalClient.trim()) patch.matriculeFiscalClient = r.matriculeFiscalClient.trim();
        if (r.vague) patch.vague = r.vague;
        if (r.nbElevesNum) patch.nbElevesNum = r.nbElevesNum;

        if (Object.keys(patch).length > 0) {
          await prisma.school.update({ where: { id: existing.id }, data: patch });
          updated++;
        } else {
          skipped++;
        }
      } else {
        const id = `PR-${String(nextNum++).padStart(3, "0")}`;
        await prisma.school.create({
          data: {
            id,
            nom: r.nom.trim(),
            gouvernorat: r.gouvernorat?.trim() || "Tunis",
            delegation: r.delegation?.trim() || r.gouvernorat?.trim() || "Tunis",
            region: "Tunisie",
            directeurFondateur: r.directeurFondateur?.trim() || "Non communiqué",
            telephone: r.telephone?.trim() || "Non communiqué",
            email: r.email?.trim() || "Non communiqué",
            matriculeFiscalClient: r.matriculeFiscalClient?.trim() || "",
            vague: r.vague || "V2",
            nbElevesNum: r.nbElevesNum || 250,
            sources: "Import CSV Command Center",
          },
        });
        created++;
      }
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "SCHOOLS_CSV_IMPORTED",
      entityType: "School",
      details: { updated, created, skipped },
    });

    return NextResponse.json({ updated, created, skipped });
  } catch (err) {
    console.error("CSV import error:", err);
    return NextResponse.json({ error: "Erreur import CSV" }, { status: 500 });
  }
}
