import fs from "fs";
import path from "path";
import { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/security";
import { computeInvoiceTotals } from "../src/lib/tunisia-fiscal";

const prisma = new PrismaClient();
const LOCAL_DATA_DIR = path.resolve(process.cwd(), "prisma", "data");
const PARENT_DIR = fs.existsSync(path.join(LOCAL_DATA_DIR, "catalogue.json"))
  ? LOCAL_DATA_DIR
  : path.resolve(process.cwd(), "..");

function parseStudents(val: string | undefined): number {
  if (!val) return 250;
  const cleaned = String(val).replace(/(\d)\s+(\d{3})\b/g, "$1$2");
  const matches = cleaned.match(/\d+/g);
  if (!matches) return 250;
  const nums = matches.map((n) => parseInt(n, 10)).filter((n) => n >= 40 && n <= 8000);
  return nums.length ? Math.max(...nums) : 250;
}

function isNamedDirector(val: string | undefined): boolean {
  if (!val) return false;
  const low = val.trim().toLowerCase();
  if (!low || low.startsWith("non communiqué")) return false;
  return !["direction ", "comité ", "réseau ", "gouvernée", "société ", "organisation ", "initié"].some((p) =>
    low.startsWith(p)
  );
}

async function main() {
  console.log("🚀 Seeding EDUGO Command Center database...");

  // 1. Admin Founder User
  const adminEmail = (process.env.ADMIN_EMAIL || "benyoussef.tm@gmail.com").toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD || "Edugo2026!ChangeMe";
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Fondateur EDUGO",
      role: "SUPER_ADMIN",
      passwordHash: hashPassword(adminPass),
      totpEnabled: false,
    },
  });

  // 2. Default Tunisian Company Fiscal Settings
  const settings = await prisma.companySettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      raisonSociale: "EDUGO EdTech SARL",
      matriculeFiscal: "1854321/A/M/000",
      codeTva: "A",
      rne: "B0123452026",
      adresse: "Les Berges du Lac 2, 1053 Tunis, Tunisie",
      telephone: "+216 71 000 000",
      email: adminEmail,
      siteWeb: "https://edugo.tn",
      banque: "BIAT — Agence Les Berges du Lac",
      ribIban: "08 000 0000000000000 00",
      tvaDefaut: 19,
      tvaFormation: 7,
      timbreFiscalMillimes: 1000,
      rsSeuilMillimes: 1000000,
      rsTauxDefaut: 1.5,
      prefixDevis: "DEV",
      prefixBc: "BC",
      prefixFacture: "FAC",
      prefixAvoir: "AV",
      exerciceActif: 2026,
    },
  });

  // 3. Import 660 Tunisian Schools
  const schoolsPath = path.join(PARENT_DIR, "prospects_ecoles_privees_tunisie.json");
  const existingSchools = await prisma.school.count();
  if (fs.existsSync(schoolsPath) && existingSchools === 0) {
    const raw = JSON.parse(fs.readFileSync(schoolsPath, "utf-8"));
    const list = raw.etablissements || [];
    console.log(`📚 Importing ${list.length} schools...`);

    const batchSize = 100;
    for (let i = 0; i < list.length; i += batchSize) {
      const slice = list.slice(i, i + batchSize);
      await prisma.school.createMany({
        data: slice.map((e: Record<string, unknown>) => {
          const seg = String(e.segment_cible || "Cible Expansion");
          const vague =
            seg === "Cible Prioritaire"
              ? "V1"
              : seg === "Cible Expansion"
              ? "V2"
              : "V3";
          const nbElevesNum = parseStudents(String(e.nb_eleves || ""));
          const offreCible = vague === "V2" ? "B2B2C_0DT" : "B2B";
          // Estimation réaliste en millimes TND
          const montantEstimeMillimes =
            vague === "V1"
              ? nbElevesNum * 45 * 1000
              : vague === "V2"
              ? Math.round(nbElevesNum * 0.35 * 95 * 0.8 * 1000)
              : 4000000;
          const sources = Array.isArray(e.sources)
            ? e.sources.join(" | ")
            : String(e.sources || "");

          return {
            id: String(e.id),
            nom: String(e.nom || ""),
            nomArabe: String(e.nom_arabe || "Non communiqué"),
            groupeScolaire: String(e.groupe_scolaire || "Indépendant"),
            segmentCible: seg,
            vague,
            tagProgramme: String(e.tag_programme || "CNP"),
            cycleSecondaire: String(e.cycle_secondaire || "Collège & Lycée"),
            typeEtablissement: String(e.type_etablissement || "Collège & Lycée privé"),
            niveauxCouverts: String(e.niveaux_couverts || ""),
            programmeCategorie: String(e.programme_categorie || ""),
            programmeDetail: String(e.programme_detail || ""),
            plateformeEleve: String(e.plateforme_eleve || "Non identifiée"),
            plateformeDetail: String(e.plateforme_detail || "Non communiqué"),
            region: String(e.region || "Grand Tunis"),
            gouvernorat: String(e.gouvernorat || "Tunis"),
            delegation: String(e.delegation || e.ville_quartier || ""),
            villeQuartier: String(e.ville_quartier || ""),
            adresse: String(e.adresse || "Non communiqué"),
            latitude: Number(e.latitude || 36.8),
            longitude: Number(e.longitude || 10.18),
            telephone: String(e.telephone || "Non communiqué"),
            email: String(e.email || "Non communiqué"),
            siteWeb: String(e.site_web || "Non communiqué"),
            directeurFondateur: String(e.directeur_fondateur || "Non communiqué"),
            anneeFondation: String(e.annee_fondation || "Non communiqué"),
            nbEleves: String(e.nb_eleves || "Non communiqué"),
            nbElevesNum,
            fraisScolarite: String(e.frais_scolarite_indicatifs || "Non communiqué"),
            prioriteProspection: String(e.priorite_prospection || "Moyenne"),
            commentaires: String(e.commentaires_observations || ""),
            sources,
            stage: "A_CONTACTER",
            offreCible,
            montantEstimeMillimes,
            probabilite: 5,
          };
        }),
      });
    }

    // Create initial Contact records for named directors
    const namedDirs = list.filter((e: Record<string, unknown>) =>
      isNamedDirector(String(e.directeur_fondateur || ""))
    );
    if (namedDirs.length) {
      await prisma.contact.createMany({
        data: namedDirs.map((e: Record<string, unknown>) => ({
          schoolId: String(e.id),
          nomComplet: String(e.directeur_fondateur),
          role: "Directeur / Fondateur",
          telephone: String(e.telephone || "").startsWith("Non")
            ? ""
            : String(e.telephone || ""),
          email: String(e.email || "").startsWith("Non")
            ? ""
            : String(e.email || ""),
          decideur: true,
        })),
      });
    }
    console.log(`✅ Imported ${list.length} schools and ${namedDirs.length} named director contacts.`);
  }

  // 4. Import 201 Active CNP Textbooks into FormationModule
  const catPath = path.join(PARENT_DIR, "catalogue.json");
  const existingMods = await prisma.formationModule.count();
  if (fs.existsSync(catPath) && existingMods === 0) {
    const cat = JSON.parse(fs.readFileSync(catPath, "utf-8"));
    const active = (cat.manuels || []).filter((m: Record<string, unknown>) => !m.archived);
    console.log(`📖 Importing ${active.length} active CNP textbooks into Formation Studio...`);
    await prisma.formationModule.createMany({
      data: active.map((m: Record<string, unknown>) => {
        const niv = String(m.niveau || "");
        const mat = String(m.matiere || "").toLowerCase();
        const isExam = niv.includes("9") || niv.toLowerCase().includes("bac") || niv.includes("4");
        const isCoreStem =
          mat.includes("math") ||
          mat.includes("phys") ||
          mat.includes("svt") ||
          mat.includes("scien") ||
          mat.includes("info") ||
          mat.includes("algo") ||
          mat.includes("tech");
        const mvp = isExam && isCoreStem;
        return {
          cnpCode: String(m.cnp_code || m.id || ""),
          cycle: String(m.cycle || "Secondaire"),
          niveau: niv || "Secondaire",
          section: String(m.section || "Tronc commun"),
          matiere: String(m.matiere || "Autre"),
          titre: String(m.title || m.filename || "Manuel CNP"),
          nbCoursManuel: Number(m.nb_cours || 0),
          nbExercicesManuel: Number(m.nb_exercices || 0),
          pages: Number(m.pages || 0),
          mvpPrioritaire: mvp,
          statut: "A_PLANIFIER",
          progressionPct: 0,
        };
      }),
    });
    console.log(`✅ Imported ${active.length} CNP textbooks.`);
  }

  // 5. Import Competitors & Commercial CMS Assets
  const existingCms = await prisma.cmsAsset.count();
  if (existingCms === 0) {
    const compPath = path.join(PARENT_DIR, "etude_marche_plateformes_tunisie.json");
    const assets: Prisma.CmsAssetCreateManyInput[] = [
      {
        categorie: "OFFRE",
        titre: "Formule 1 — Pack Pilote 9ème & Bac (2 500 – 4 000 TND HT/an)",
        cibleTag: "Vague 1 · Pied dans la porte",
        prix: "2 500 – 4 000 TND HT / an",
        contenu:
          "Périmètre : classes d'examens uniquement (9ème année + 4ème Bac toutes sections).\nObjectif : prouver le ROI dès le 1er trimestre (usage élèves + progression moyennes) pour convertir tout l'établissement à la rentrée suivante.",
      },
      {
        categorie: "OFFRE",
        titre: "Formule 2 — Licence École Complète B2B (40 – 60 TND HT/élève/an)",
        cibleTag: "Vague 1 · Groupes & Écoles Premium",
        prix: "40 – 60 TND HT / élève / an (25–35 TND dès 800+ élèves)",
        contenu:
          "Accès complet 7e → Bac + espace professeurs (devoirs en 2 clics & auto-correction) + radar de lacunes Direction + marque blanche école. Représente < 1,5 % des frais de scolarité annuels.",
      },
      {
        categorie: "OFFRE",
        titre: "Formule 3 — Modèle Viral « École à 0 DT » B2B2C (79 – 119 TND TTC/parent/an)",
        cibleTag: "Vague 2 · 461 Écoles Expansion",
        prix: "0 DT pour l'école · 79–119 TND TTC/parent/an (rétrocession 15–20 %)",
        contenu:
          "Lève toute barrière budgétaire pour les directions : coût fixe 0 DT + rétrocession 15–20 % à l'école. Pour les parents : 8× moins cher que TakiAcademy avec le suivi direct des professeurs de l'enfant.",
      },
      {
        categorie: "TEMPLATE_EMAIL",
        titre: "Email Vague 1 — École équipée ERP (PRONOTE / Educanet / AMED)",
        cibleTag: "Vague 1 · Plug-in Pédagogique",
        contenu:
          "Objet : Compléter {{plateforme}} par un LMS interactif 100 % programme tunisien pour {{ecole}}\n\nBonjour {{directeur}},\n\nVotre établissement {{ecole}} dispose déjà de {{plateforme}} pour le suivi administratif. Mais vos familles dépensent encore 800 à 2 500 DT/an sur des plateformes externes pour le Bac et le Concours 9ème.\n\nEDUGO se branche en 48h en couche pédagogique clé en main (sans toucher à {{plateforme}}) : cours interactifs alignés sur les 201 manuels CNP, exercices auto-corrigés qui font gagner 3 à 5 h/semaine à vos professeurs, et radar de lacunes par classe.\n\nPuis-je vous montrer une démo de 15 minutes cette semaine ?",
      },
      {
        categorie: "SCRIPT_APPEL",
        titre: "Script Phoning Vague 2 — Offre « École à 0 DT » (Directeurs régionaux)",
        cibleTag: "Vague 2 · Expansion 0 DT",
        contenu:
          "1. Accroche : Bonjour {{directeur}}, je dirige EDUGO, la plateforme interactive 100 % programme tunisien (7e au Bac).\n2. Douleur : Aujourd'hui vos parents paient 1 000 DT sur TakiAcademy hors de votre école.\n3. Offre choc : Nous équipons {{ecole}} à votre nom pour 0 DT de budget école, avec 15 % de rétrocession pour l'établissement, et un tarif de 89 DT/an seulement pour vos familles.\n4. Call-to-action : Je passe ou je vous montre en 10 minutes sur WhatsApp/Zoom jeudi à 10h ?",
      },
    ];

    if (fs.existsSync(compPath)) {
      const compData = JSON.parse(fs.readFileSync(compPath, "utf-8"));
      const groups: Array<[string, string]> = [
        ["editeurs_tunisiens_erp_ent", "ERP Tunisien (Complémentaire)"],
        ["editeurs_francophones_europeens", "Francophone / Européen"],
        ["editeurs_internationaux_ib_anglophones", "International / IB"],
        ["acteurs_b2c_contenu_cnp_et_public", "B2C Contenu CNP / Public"],
      ];
      for (const [key, rel] of groups) {
        for (const c of compData[key] || []) {
          const clients = Array.isArray(c.clients_tunisie_verifies)
            ? c.clients_tunisie_verifies.join(" · ")
            : String(c.clients_tunisie_verifies || "");
          const fonc = Array.isArray(c.fonctionnalites)
            ? c.fonctionnalites.join(", ")
            : String(c.fonctionnalites || c.positionnement || "");
          assets.push({
            categorie: "BATTLECARD",
            titre: String(c.nom || "Acteur"),
            cibleTag: rel,
            editeur: String(c.editeur || ""),
            pays: String(c.pays_ville || "Tunisie"),
            annee: String(c.annee_creation || ""),
            dirigeants: String(c.dirigeants_proprietaire || ""),
            prix: String(c.prix_modele || "Sur devis"),
            clientsTn: clients,
            contenu: String(c.offre_commerciale || c.positionnement || ""),
            forces: fonc,
            faiblesses:
              rel.includes("B2C")
                ? "100 % B2C, prix élevé (800–2 500 DT/an), zéro outil prof/direction."
                : String(c.nom || "").toLowerCase().includes("noor")
                ? "Conflit d'intérêts majeur : détenu par Les Écoles Idéales."
                : "ERP administratif pur sans bibliothèque de cours & exercices interactifs CNP.",
            relation: rel,
          });
        }
      }
    }

    await prisma.cmsAsset.createMany({ data: assets });
    console.log(`✅ Imported ${assets.length} CMS assets & battlecards.`);
  }

  // 6. Seed Mode Projet (Pilotage de l'App EDUGO existante + Formations + Commercial + Fiscal)
  const existingTasks = await prisma.projectTask.count();
  if (existingTasks === 0) {
    await prisma.projectTask.createMany({
      data: [
        {
          axe: "APP_EXISTANTE",
          epic: "Lecteur & Exercices",
          milestone: "J30_MVP",
          titre: "Finaliser le rendu Arabe RTL + formules LaTeX mobile-first dans l'app EDUGO",
          description: "Vérifier l'affichage parfait sur smartphones Android/iOS (>80% d'usage Tunisie) pour Maths, Physique et Philo.",
          priorite: "P0",
          statut: "EN_COURS",
          progressionPct: 65,
          debloqueVague: "V1",
        },
        {
          axe: "APP_EXISTANTE",
          epic: "Espace Professeur",
          milestone: "J30_MVP",
          titre: "Assignation de séries d'exercices en 2 clics + auto-correction instantanée",
          description: "Facteur n°1 d'adoption professeurs : gain de 3 à 5 h/semaine démontrable en démo live.",
          priorite: "P0",
          statut: "A_FAIRE",
          progressionPct: 30,
          debloqueVague: "V1",
        },
        {
          axe: "APP_EXISTANTE",
          epic: "Onboarding Écoles",
          milestone: "J30_MVP",
          titre: "Connecteur import CSV classes/élèves (compatible exports PRONOTE & Educanet)",
          description: "Permettre un déploiement d'école pilote en 48h sans migration ERP lourde.",
          priorite: "P0",
          statut: "A_FAIRE",
          progressionPct: 20,
          debloqueVague: "V1",
        },
        {
          axe: "APP_EXISTANTE",
          epic: "Radar Direction & Parents",
          milestone: "J60_VAGUE1",
          titre: "Tableau de bord Direction : alertes précoces de lacunes par classe et chapitre CNP",
          description: "Argument de vente clé pour les directeurs d'écoles privées en Vague 1.",
          priorite: "P1",
          statut: "BACKLOG",
          progressionPct: 10,
          debloqueVague: "V1",
        },
        {
          axe: "APP_EXISTANTE",
          epic: "Paiement Tunisie",
          milestone: "J90_PILOTES",
          titre: "Intégrer passerelle Flouci / Konnect / D17 pour le modèle B2B2C « École à 0 DT »",
          description: "Encaissement direct parent (79–119 DT/an) + calcul automatique de la rétrocession 15–20% à l'école.",
          priorite: "P1",
          statut: "BACKLOG",
          progressionPct: 0,
          debloqueVague: "V2",
        },
        {
          axe: "FORMATIONS",
          epic: "MVP Examens CNP",
          milestone: "J30_MVP",
          titre: "Produire les parcours interactifs prioritaires 9ème année (Maths, Sciences, Info)",
          description: "Contenu original mappé sur les manuels CNP (zéro scan PDF brut — conformité PI).",
          priorite: "P0",
          statut: "EN_COURS",
          progressionPct: 40,
          debloqueVague: "V1",
        },
        {
          axe: "FORMATIONS",
          epic: "MVP Examens CNP",
          milestone: "J30_MVP",
          titre: "Produire les parcours Bac Maths / Sciences / Tech / Éco (Trimestre 1 & 2)",
          description: "Fiches synthèses, exercices auto-corrigés et sujets type Bac Blanc.",
          priorite: "P0",
          statut: "EN_COURS",
          progressionPct: 35,
          debloqueVague: "V1",
        },
        {
          axe: "COMMERCIAL",
          epic: "Campagne Vague 1",
          milestone: "J60_VAGUE1",
          titre: "Contacter les 38 écoles Priorité Haute (AMED, Bouebdelli, Elite Sfax, Taybah, Da Vinci...)",
          description: "Séquence email personnalisé + appel direct sur les 48 directeurs nommés pour décrocher 10+ démos.",
          priorite: "P0",
          statut: "A_FAIRE",
          progressionPct: 15,
          debloqueVague: "V1",
        },
        {
          axe: "COMMERCIAL",
          epic: "Pilotes & Preuve ROI",
          milestone: "J90_PILOTES",
          titre: "Signer 3 à 5 Packs Pilotes 9ème & Bac (2 500 – 4 000 TND/école)",
          description: "Mesurer l'engagement hebdomadaire élèves et préparer les témoignages directeurs pour Fév.–Mai.",
          priorite: "P0",
          statut: "BACKLOG",
          progressionPct: 0,
          debloqueVague: "V1",
        },
        {
          axe: "OPS_FINANCE",
          epic: "Conformité Tunisie",
          milestone: "J60_VAGUE1",
          titre: "Valider le taux TVA applicable (19% SaaS vs 7% formation) et le circuit El Fatoora/TTN avec l'expert-comptable",
          description: "Confirmer le paramétrage définitif dans EDUGO Command Center + conformité INPDP (Loi 2004-63).",
          priorite: "P1",
          statut: "A_FAIRE",
          progressionPct: 25,
          debloqueVague: "V1",
        },
      ],
    });
    console.log("✅ Seeded 10 Mode Projet roadmap tasks.");
  }

  // 7. Seed 1 Sample Tunisian Devis (DEV-2026-0001) for instant demo
  const existingInv = await prisma.invoice.count();
  if (existingInv === 0) {
    const sampleItems = [
      {
        designation: "Pack Pilote EDUGO — Classes 9ème année & 4ème Bac (Accès LMS + Contenu CNP)",
        quantite: 1,
        prixUnitaireMillimes: 3500000, // 3 500,000 TND
        remisePct: 0,
        tauxTva: 19,
      },
      {
        designation: "Onboarding professeurs & import CSV classes/élèves (Déploiement 48h)",
        quantite: 1,
        prixUnitaireMillimes: 500000, // 500,000 TND
        remisePct: 100, // Offert au pilote !
        tauxTva: 19,
      },
    ];
    const totals = computeInvoiceTotals({
      type: "DEVIS",
      items: sampleItems,
      timbreFiscalMillimes: settings.timbreFiscalMillimes,
      rsTaux: 0,
    });
    await prisma.invoice.create({
      data: {
        numero: "DEV-2026-0001",
        type: "DEVIS",
        statut: "BROUILLON",
        locked: false,
        schoolId: "PR-009",
        clientNom: "Collège & Lycée Privé Bouebdelli (Fondation Bouebdelli)",
        clientMf: "0000000/A/M/000",
        clientAdresse: "8 Rue d'Angola, Belvédère, Tunis",
        clientEmail: "direction@bouebdelli.tn",
        dateEmission: new Date(),
        dateEcheance: new Date(Date.now() + 30 * 86400 * 1000),
        totalHtMillimes: totals.totalHtMillimes,
        totalTvaMillimes: totals.totalTvaMillimes,
        timbreFiscalMillimes: totals.timbreFiscalMillimes,
        totalTtcMillimes: totals.totalTtcMillimes,
        netAPayerMillimes: totals.netAPayerMillimes,
        modePaiement: "Virement bancaire",
        notes: "Devis exemple prêt à convertir en Bon de Commande puis en Facture conforme Loi de Finances Tunisie.",
        items: {
          create: totals.lines.map((l, idx) => ({
            designation: l.designation,
            quantite: l.quantite,
            prixUnitaireMillimes: l.prixUnitaireMillimes,
            remisePct: l.remisePct,
            tauxTva: l.tauxTva,
            totalHtMillimes: l.totalHtMillimes,
            totalTvaMillimes: l.totalTvaMillimes,
            orderIndex: idx,
          })),
        },
      },
    });
    console.log("✅ Seeded sample Tunisian Devis DEV-2026-0001.");
  }

  // 8. Seed 3 Sample Appointments across Tunisia (Grand Tunis, Sahel, Sfax) for Agenda & RDV Map demo
  const existingAppts = await prisma.appointment.count();
  if (existingAppts === 0) {
    const now = Date.now();
    await prisma.appointment.createMany({
      data: [
        {
          schoolId: "PR-009",
          titre: "Démo live Direction — Pack Pilote 9ème & Bac",
          type: "VISITE_ECOLE",
          statut: "CONFIRME",
          dateDebut: new Date(now + 1 * 86400 * 1000),
          dureeMin: 45,
          lieuOuLien: "8 Rue d'Angola, Belvédère, Tunis",
          contactNom: "Fares Tlemsani (Directeur Lycée)",
          notes: "Présenter la complémentarité avec PRONOTE + exercices auto-corrigés CNP.",
        },
        {
          schoolId: "PR-078",
          titre: "Présentation LMS Marque Blanche Groupe AMED",
          type: "VISITE_ECOLE",
          statut: "PLANIFIE",
          dateDebut: new Date(now + 2 * 86400 * 1000),
          dureeMin: 60,
          lieuOuLien: "Campus AMED Sahloul, Sousse",
          contactNom: "Mongi Dhemaied (Fondateur & DG)",
          notes: "Offre multi-campus 25–35 DT/élève en complément d'AMED Educa.",
        },
        {
          schoolId: "PR-126",
          titre: "Démo Visio — Elite Education Group Sfax",
          type: "DEMO_VISIO",
          statut: "PLANIFIE",
          dateDebut: new Date(now + 3 * 86400 * 1000),
          dureeMin: 45,
          lieuOuLien: "https://meet.google.com/edugo-demo-sfax",
          contactNom: "Slim Hachicha (DG)",
          notes: "Approche qualité ISO 21001 & suivi analytique des classes.",
        },
      ],
    });
    await prisma.school.updateMany({
      where: { id: { in: ["PR-009", "PR-078", "PR-126"] } },
      data: { stage: "DEMO_PLANIFIEE", probabilite: 35 },
    });
    console.log("✅ Seeded 3 sample geolocated appointments across Tunisia.");
  }

  // 9. Seed 6 Commercial Offers & Packages for Catalog & 1-click Billing
  const existingPkgs = await prisma.catalogPackage.count();
  if (existingPkgs === 0) {
    await prisma.catalogPackage.createMany({
      data: [
        {
          code: "PKG-PILOTE",
          nom: "Pack Pilote Examens (9ème année & 4ème Bac)",
          categorie: "PACK_PILOTE",
          description: "Accès complet LMS interactif CNP pour les classes d'examens (9ème + Bac toutes sections), devoirs auto-corrigés et suivi Direction.",
          unite: "Forfait / an",
          prixUnitaireMillimes: 3500000,
          tauxTva: 19,
          vagueCible: "V1",
        },
        {
          code: "PKG-B2B-STD",
          nom: "Licence École Complète EDUGO (7e → Bac)",
          categorie: "LICENCE_B2B",
          description: "Licence annuelle par élève incluant tous les cours & exercices interactifs CNP, espace professeurs (gain 3–5 h/sem.) et radar parents.",
          unite: "Élève / an",
          prixUnitaireMillimes: 45000,
          tauxTva: 19,
          vagueCible: "V1",
        },
        {
          code: "PKG-B2B-GRP",
          nom: "Licence Groupe Multi-Campus (800+ élèves)",
          categorie: "LICENCE_B2B",
          description: "Tarif dégressif grands groupes privés (AMED, Bouebdelli, Elite Sfax, Taybah...) avec pilotage consolidé multi-sites.",
          unite: "Élève / an",
          prixUnitaireMillimes: 30000,
          tauxTva: 19,
          vagueCible: "V1",
        },
        {
          code: "PKG-0DT",
          nom: "Convention Modèle « École à 0 DT » (B2B2C)",
          categorie: "B2B2C_0DT",
          description: "0 DT de coût fixe pour l'établissement + rétrocession 15–20% sur les abonnements parents (79–119 TND TTC/an).",
          unite: "Convention / an",
          prixUnitaireMillimes: 0,
          tauxTva: 19,
          vagueCible: "V2",
        },
        {
          code: "PKG-ONBOARD",
          nom: "Déploiement 48h, Import CSV & Formation Profs",
          categorie: "SERVICE_ONBOARDING",
          description: "Import des classes/élèves depuis PRONOTE/Educanet, création des comptes et session d'onboarding professeurs (45 min).",
          unite: "Forfait",
          prixUnitaireMillimes: 500000,
          tauxTva: 19,
          vagueCible: "V1",
        },
        {
          code: "PKG-BRAND",
          nom: "Option Marque Blanche École (Sous-domaine & Logo)",
          categorie: "OPTION",
          description: "Portail dédié aux couleurs de l'établissement (ex: lms.ecole.tn), logo personnalisé et certificats élèves brandés.",
          unite: "Forfait / an",
          prixUnitaireMillimes: 1200000,
          tauxTva: 19,
          vagueCible: "V1",
        },
      ],
    });
    console.log("✅ Seeded 6 EDUGO commercial packages.");
  }

  console.log("🎉 EDUGO Command Center database ready!");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
