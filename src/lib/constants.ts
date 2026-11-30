export const FUNNEL_STAGES = [
  { id: "A_CONTACTER", label: "1. À contacter", prob: 5, color: "bg-slate-500" },
  { id: "CONTACTE", label: "2. Contacté", prob: 15, color: "bg-sky-500" },
  { id: "DEMO_PLANIFIEE", label: "3. Démo planifiée", prob: 35, color: "bg-indigo-500" },
  { id: "DEMO_REALISEE", label: "4. Démo réalisée", prob: 50, color: "bg-violet-500" },
  { id: "DEVIS_PILOTE", label: "5. Devis / Pilote", prob: 70, color: "bg-amber-500" },
  { id: "NEGOCIATION", label: "6. Négociation / BC", prob: 85, color: "bg-orange-500" },
  { id: "SIGNE", label: "7. Signé ✅", prob: 100, color: "bg-emerald-600" },
  { id: "PERDU_REPORTE", label: "Reporté / Perdu", prob: 0, color: "bg-rose-500" },
] as const;

export const WAVES = [
  { id: "V1", label: "Vague 1 · Prioritaires", desc: "170 écoles CNP/Mixtes enrichies (B2B / Pilote)" },
  { id: "V2", label: "Vague 2 · Expansion", desc: "461 écoles MEN 2026 (Modèle « École à 0 DT »)" },
  { id: "V3", label: "Vague 3 · Hors CNP", desc: "29 écoles internationales & alliances ERP" },
] as const;

export const GOVERNORATES = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa", "Jendouba",
  "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia", "Manouba",
  "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid", "Siliana",
  "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

export const TASK_AXES = [
  { id: "APP_EXISTANTE", label: "App EDUGO Existante", color: "bg-blue-600" },
  { id: "FORMATIONS", label: "Formations CNP", color: "bg-emerald-600" },
  { id: "COMMERCIAL", label: "Prospection & Vagues", color: "bg-violet-600" },
  { id: "OPS_FINANCE", label: "Ops & Conformité TN", color: "bg-amber-600" },
] as const;

export const TASK_STATUSES = [
  { id: "BACKLOG", label: "Backlog" },
  { id: "A_FAIRE", label: "À faire" },
  { id: "EN_COURS", label: "En cours" },
  { id: "EN_TEST", label: "QA / Test" },
  { id: "FAIT", label: "Terminé ✅" },
] as const;

export const MILESTONES = [
  { id: "J30_MVP", label: "J30 · MVP Examens" },
  { id: "J60_VAGUE1", label: "J60 · Campagne V1" },
  { id: "J90_PILOTES", label: "J90 · 3–5 Pilotes" },
  { id: "M6_RENTREE", label: "M6 · Contrats Rentrée" },
] as const;

export const FORMATION_STATUSES = [
  { id: "A_PLANIFIER", label: "À planifier", pct: 0 },
  { id: "REDACTION", label: "Rédaction", pct: 25 },
  { id: "INTERACTIF", label: "Interactif (RTL/LaTeX)", pct: 60 },
  { id: "RELECTURE", label: "Relecture prof", pct: 85 },
  { id: "PUBLIE", label: "Publié ✅", pct: 100 },
] as const;

export function formatTndClient(millimes: number): string {
  const sign = millimes < 0 ? "-" : "";
  const abs = Math.abs(Math.round(millimes || 0));
  const dinars = Math.floor(abs / 1000);
  const mils = abs % 1000;
  return `${sign}${dinars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")},${mils
    .toString()
    .padStart(3, "0")} TND`;
}

export const DEFAULT_ONBOARDING_48H = [
  { ordre: 1, titre: "Contrat signé & Bon de Commande / Acompte validé", description: "Vérifier Matricule Fiscal, facture générée et validation Direction." },
  { ordre: 2, titre: "Collecte fichier CSV classes, élèves & professeurs", description: "Import direct depuis PRONOTE / Educanet ou modèle Excel EDUGO." },
  { ordre: 3, titre: "Déploiement espace école & marque blanche (sous-domaine + logo)", description: "Configuration tenant école et activation des niveaux CNP (7e–Bac)." },
  { ordre: 4, titre: "Création comptes Direction, Professeurs & Parents", description: "Envoi des accès sécurisés et activation suivi parental." },
  { ordre: 5, titre: "Session d'onboarding Professeurs (45 min live)", description: "Démonstration assignation devoirs en 2 clics & auto-correction." },
  { ordre: 6, titre: "Go-Live Élèves & Bilan J+14", description: "Vérification taux de connexion élèves (>70%) et 1er rapport radar Direction." },
];
