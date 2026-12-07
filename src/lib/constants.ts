export const FUNNEL_STAGES = [
  { id: "A_CONTACTER", label: "1. À contacter", prob: 5, color: "bg-[#797E93]", hex: "#797E93" },
  { id: "CONTACTE", label: "2. Contacté", prob: 15, color: "bg-[#579BFC]", hex: "#579BFC" },
  { id: "DEMO_PLANIFIEE", label: "3. Démo planifiée", prob: 35, color: "bg-[#6161FF]", hex: "#6161FF" },
  { id: "DEMO_REALISEE", label: "4. Démo réalisée", prob: 50, color: "bg-[#A25DDC]", hex: "#A25DDC" },
  { id: "DEVIS_PILOTE", label: "5. Devis / Pilote", prob: 70, color: "bg-[#FDAB3D]", hex: "#FDAB3D" },
  { id: "NEGOCIATION", label: "6. Négociation / BC", prob: 85, color: "bg-[#FF642E]", hex: "#FF642E" },
  { id: "SIGNE", label: "7. Signé ✓", prob: 100, color: "bg-[#00C875]", hex: "#00C875" },
  { id: "PERDU_REPORTE", label: "Reporté / Perdu", prob: 0, color: "bg-[#E2445C]", hex: "#E2445C" },
] as const;

export const WAVES = [
  { id: "V1", label: "Vague 1 · Prioritaires", desc: "170 écoles CNP/Mixtes enrichies (B2B / Pilote)", hex: "#00C875" },
  { id: "V2", label: "Vague 2 · Expansion", desc: "461 écoles MEN 2026 (Modèle « École à 0 DT »)", hex: "#6161FF" },
  { id: "V3", label: "Vague 3 · Hors CNP", desc: "29 écoles internationales & alliances ERP", hex: "#FDAB3D" },
] as const;

export const GOVERNORATES = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa", "Jendouba",
  "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia", "Manouba",
  "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid", "Siliana",
  "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

export const TASK_AXES = [
  { id: "APP_EXISTANTE", label: "App EDUGO", color: "bg-[#6161FF]", hex: "#6161FF" },
  { id: "FORMATIONS", label: "Formations CNP", color: "bg-[#00C875]", hex: "#00C875" },
  { id: "COMMERCIAL", label: "Prospection & Vagues", color: "bg-[#A25DDC]", hex: "#A25DDC" },
  { id: "OPS_FINANCE", label: "Ops & Conformité TN", color: "bg-[#FDAB3D]", hex: "#FDAB3D" },
] as const;

export const TASK_STATUSES = [
  { id: "BACKLOG", label: "Backlog", hex: "#797E93" },
  { id: "A_FAIRE", label: "À faire", hex: "#579BFC" },
  { id: "EN_COURS", label: "En cours", hex: "#FDAB3D" },
  { id: "EN_TEST", label: "QA / Test", hex: "#A25DDC" },
  { id: "FAIT", label: "Terminé ✓", hex: "#00C875" },
] as const;

export const MILESTONES = [
  { id: "J30_MVP", label: "J30 · MVP Examens", hex: "#6161FF" },
  { id: "J60_VAGUE1", label: "J60 · Campagne V1", hex: "#00C875" },
  { id: "J90_PILOTES", label: "J90 · 3–5 Pilotes", hex: "#A25DDC" },
  { id: "M6_RENTREE", label: "M6 · Contrats Rentrée", hex: "#FDAB3D" },
] as const;

export const FORMATION_STATUSES = [
  { id: "A_PLANIFIER", label: "À planifier", pct: 0, hex: "#797E93" },
  { id: "REDACTION", label: "Rédaction", pct: 25, hex: "#FDAB3D" },
  { id: "INTERACTIF", label: "Interactif (RTL/LaTeX)", pct: 60, hex: "#579BFC" },
  { id: "RELECTURE", label: "Relecture prof", pct: 85, hex: "#A25DDC" },
  { id: "PUBLIE", label: "Publié ✓", pct: 100, hex: "#00C875" },
] as const;

export const CHAPTER_STATUSES = [
  { id: "A_REDIGER", label: "À rédiger", hex: "#797E93" },
  { id: "EN_COURS", label: "Rédaction", hex: "#FDAB3D" },
  { id: "INTERACTIF", label: "Interactif / Quiz", hex: "#579BFC" },
  { id: "VALIDE", label: "Validé ✓", hex: "#00C875" },
] as const;

export const WORK_PRIORITIES = [
  { id: "CRITIQUE", label: "Critique", hex: "#333333", badgeCls: "bg-[#333333] text-white" },
  { id: "HAUTE", label: "Haute", hex: "#E2445C", badgeCls: "bg-[#E2445C] text-white" },
  { id: "NORMALE", label: "Moyenne", hex: "#579BFC", badgeCls: "bg-[#579BFC] text-white" },
  { id: "BASSE", label: "Basse", hex: "#797E93", badgeCls: "bg-[#797E93] text-white" },
] as const;

export const OKR_CATEGORIES = [
  { id: "CA_REVENUE", label: "Chiffre d'Affaires", hex: "#00C875" },
  { id: "CRM_VENTES", label: "Acquisition Écoles", hex: "#6161FF" },
  { id: "CONTENU_CNP", label: "Studio Cours CNP", hex: "#A25DDC" },
  { id: "PRODUIT_TECH", label: "Produit & Tech", hex: "#0086C0" },
  { id: "FINANCE", label: "Trésorerie & Marges", hex: "#FDAB3D" },
] as const;

export const OKR_PERIOD_TYPES = [
  { id: "MENSUEL", label: "Mensuel" },
  { id: "TRIMESTRIEL", label: "Trimestriel" },
  { id: "ANNUEL", label: "Annuel" },
] as const;

export const OKR_STATUSES = [
  { id: "EN_BONNE_VOIE", label: "En bonne voie", hex: "#00C875" },
  { id: "A_RISQUE", label: "À risque", hex: "#FDAB3D" },
  { id: "EN_RETARD", label: "En retard", hex: "#E2445C" },
  { id: "ATTEINT", label: "Atteint ✓", hex: "#6161FF" },
] as const;

export const OKR_AUTO_METRICS = [
  { id: "MANUAL", label: "Saisie manuelle (Check-in)", defaultUnit: "UNITES" },
  { id: "CA_FACTURE_TND", label: "⚡ Sync : CA Facturé TTC (TND)", defaultUnit: "TND" },
  { id: "CA_ENCAISSE_TND", label: "⚡ Sync : CA Encaissé réel (TND)", defaultUnit: "TND" },
  { id: "PIPELINE_B2B_TND", label: "⚡ Sync : Pipeline CRM pondéré (TND)", defaultUnit: "TND" },
  { id: "ECOLES_SIGNEES", label: "⚡ Sync : Écoles signées (CRM)", defaultUnit: "ECOLES" },
  { id: "DEMOS_PLANIFIEES", label: "⚡ Sync : Démos planifiées / réalisées", defaultUnit: "DEMOS" },
  { id: "DEVIS_ACTIFS", label: "⚡ Sync : Devis & Pilotes envoyés", defaultUnit: "UNITES" },
  { id: "MODULES_CNP_PUBLIES", label: "⚡ Sync : Modules CNP publiés", defaultUnit: "MODULES" },
  { id: "TACHES_ROADMAP_FAITES", label: "⚡ Sync : Tâches Roadmap terminées", defaultUnit: "TACHES" },
] as const;

export function getAvatarColor(name: string): string {
  const palette = ["#6161FF", "#00C875", "#A25DDC", "#FDAB3D", "#E2445C", "#0086C0", "#FF642E"];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % palette.length;
  return palette[Math.abs(h) % palette.length];
}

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
