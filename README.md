# EDUGO Command Center

Plateforme interne centralisée (hors application LMS EDUGO existante) combinant :
1. **CRM & Prospection par Vagues (`660` écoles privées tunisiennes)** — Liste bilingue FR/Arabe, Tunnel Kanban 7 étapes (Optimistic UI), Carte interactive de Tunisie, Fiches éditables & Journal d'activités/relances.
2. **Facturation & Gestion Commerciale — Loi de Finances Tunisie (TND)** — Chaîne complète `Devis → Bon de Commande → Facture verrouillée → Avoir`, précision en **millimes (`TND`)**, arrêté en toutes lettres, Matricule Fiscal & RNE, TVA `19% / 7% / 0%` (suspension de TVA avec attestation), **Timbre Fiscal (`1,000 TND`)**, **Retenue à la Source (`RS` / Tej)** et génération **PDF A4 instantanée**.
3. **CMS Commercial & Studio Formations (`201` manuels CNP)** — Suivi de production par niveau/matière (filtre MVP Examens 9ème & Bac) + Scripts d'appel, Templates Email, Offres & **32 Battlecards**.
4. **Mode Projet (Pilotage App EDUGO Existante)** — Kanban 5 colonnes, priorités `P0/P1/P2` et jalons (`J30`, `J60`, `J90`, `M6`).
5. **Sécurité & Authentification** — Hashage `scrypt`, cookies `HttpOnly`, **2FA TOTP** (Google Authenticator / Authy + codes de secours), **RBAC**, en-têtes **OWASP** (`CSP`, `HSTS`, `X-Frame-Options`) et **Audit Trail immuable**.

## Démarrage local

```bash
npm run dev
```

Ouvrez `http://localhost:3000` :
- **Email initial :** `benyoussef.tm@gmail.com`
- **Mot de passe initial :** `Edugo2026!ChangeMe`
- Activez immédiatement la **2FA TOTP** depuis le bouton *Sécurité 2FA* dans la barre latérale.

## Déploiement sur Vercel (GitHub → Vercel)

1. Créez un dépôt privé sur GitHub puis poussez ce dossier :
   ```bash
   git remote add origin https://github.com/<votre-compte>/edugo-command-center.git
   git push -u origin main
   ```
2. Dans **Vercel**, importez le dépôt `edugo-command-center` et ajoutez une base **PostgreSQL** (Neon ou Supabase).
3. Dans `prisma/schema.prisma`, passez `provider = "postgresql"` et configurez les variables d'environnement Vercel :
   - `DATABASE_URL` *(URL PostgreSQL SSL Supabase/Neon)*
   - `AUTH_SECRET` *(générer via `openssl rand -hex 32`)*
   - `ENCRYPTION_KEY` *(générer via `openssl rand -hex 32`)*
4. Exécutez `npx prisma db push && npm run db:seed` une seule fois sur la base production.
