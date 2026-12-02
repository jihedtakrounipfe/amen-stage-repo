# Ecosystème Auto Global

Monorepo Next.js 15 avec Route Groups pour 3 sites :
- **Trading** : Site vitrine Trading campany (Design Luxe)
- **Amen** : Site service Tunisie (Design Corporate)
- **Admin** : CRM et Back-office

## Stack Technique

- Next.js 15 (App Router)
- TypeScript
- Prisma + MySQL
- TailwindCSS + Shadcn/ui
- NextAuth (Credentials + OAuth)
- Google Gemini API
- Vercel Blob Storage

## Installation

\`\`\`bash
npm install
\`\`\`

## Configuration

1. Copier `.env.example` vers `.env`
2. Configurer les variables d'environnement
3. Configurer Prisma : `npm run db:push`

## Développement

\`\`\`bash
npm run dev
\`\`\`

## Affichage des prix en devise client (base USD)

Le **stockage** des montants (DB) reste en **USD**. La **conversion** est faite uniquement au moment de l’**affichage** via un provider FX (avec cache serveur ~15 min).

### Variables d’environnement (FX)

- `FX_API_BASE_URL`: URL de l’endpoint `latest` qui retourne un JSON du style `{ rates: { EUR: 0.9 } }`
- `FX_API_KEY`: clé API (optionnelle selon le provider)
- `FX_API_KEY_PARAM`: nom du paramètre de clé (optionnel, défaut `apikey`)

Exemple sans clé (recommandé):

\`\`\`bash
FX_API_BASE_URL="https://latest.currency-api.pages.dev/v1/currencies/usd.json"
\`\`\`

### Choix de devise côté client

- Cookie: `DISPLAY_CURRENCY` (ex: `USD`, `EUR`, `TND`)
- UI: le sélecteur est dans le header Trading.

## Structure

- `app/trading/` - Site Trading campany
- `app/(amen)/` - Site Tunisie
- `app/(admin)/` - CRM
- `lib/` - Utilitaires et clients
- `components/` - Composants réutilisables
- `prisma/` - Schéma de base de données




