import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().default('postgres://kolo:kolo_dev_pw@localhost:5432/kolo_crm'),
  // Connexion directe (sans pooler) pour les migrations : fournie par l'intégration Neon de Vercel.
  DATABASE_URL_UNPOOLED: z.string().optional(),
  DB_POOL_MAX: z.coerce.number().optional(),
  REDIS_URL: z.string().optional(),
  APP_URL: z.string().optional(),
  API_PUBLIC_URL: z.string().optional(),
  // Hébergement : « vercel » ou « supabase » (fonctions sans serveur) ou « server » (Docker, VPS). Détecté automatiquement sur Vercel.
  KOLO_PLATFORM: z.enum(['vercel', 'supabase', 'server']).optional(),
  VERCEL: z.string().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
  VERCEL_URL: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  // Clé maîtresse pour chiffrer secrets et configurations des connecteurs (AES-256-GCM) :
  // 64 caractères hexadécimaux (openssl rand -hex 32) ou toute chaîne aléatoire d'au moins 32 caractères
  // (par exemple la valeur du bouton « Generate » de Render), convertie en clé de 32 octets par SHA-256.
  ENCRYPTION_KEY: z.string().regex(/^\S{32,}$/).default('0'.repeat(64)),
  SESSION_TTL_HOURS: z.coerce.number().default(12),
  STORAGE_DIR: z.string().default('./storage'),
  EXTERNAL_TIMEOUT_MS: z.coerce.number().default(8000),
  // Fournisseurs (tous facultatifs : sans clé, le connecteur passe en mode « bac à sable » journalisé).
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('KOLO CRM <no-reply@kolobrandstudio.com>'),
  // Adresse professionnelle de Kolo : adresse de réponse des e-mails envoyés aux prospects et clients.
  CONTACT_EMAIL: z.string().email().default('xavier.kadjo@kolobrandstudio.com'),
  BREVO_API_KEY: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM: z.string().optional(),
  ORANGE_SMS_CLIENT_ID: z.string().optional(),
  ORANGE_SMS_CLIENT_SECRET: z.string().optional(),
  ORANGE_SMS_SENDER: z.string().optional(),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  CINETPAY_API_KEY: z.string().optional(),
  CINETPAY_SITE_ID: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-opus-5-5'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
});

// Variables : process.env, ou l'objet fourni par l'hébergement Supabase (process.env y est en lecture seule).
export const ENV: Record<string, string | undefined> = (globalThis as any).__KOLO_ENV ?? process.env;
// Valeurs nettoyées : espaces et retours à la ligne collés par erreur retirés, champ vide = non défini.
const raw = Object.fromEntries(Object.entries(ENV).map(([k, v]) => [k, typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined]));
// Intégration Neon de Vercel : selon sa version, la base arrive en DATABASE_URL ou en POSTGRES_URL.
raw.DATABASE_URL ??= raw.POSTGRES_URL;
raw.DATABASE_URL_UNPOOLED ??= raw.POSTGRES_URL_NON_POOLING;
if ((raw.KOLO_PLATFORM === 'vercel' || (!raw.KOLO_PLATFORM && raw.VERCEL)) && !raw.DATABASE_URL) {
  throw new Error('Aucune base de données : dans Vercel, ouvrez l’onglet Storage, créez une base Neon (région Frankfurt), connectez-la au projet, puis relancez le déploiement.');
}
const result = Env.safeParse(raw);
if (!result.success) {
  const vars = result.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Configuration invalide : ${vars}. ENCRYPTION_KEY doit faire au moins 32 caractères, sans espace (par exemple : openssl rand -hex 32).`);
}
const data = result.data;
const platform = data.KOLO_PLATFORM ?? (data.VERCEL ? 'vercel' : 'server');
const serverless = platform !== 'server';
// Sur Vercel, l'adresse publique est connue : pas besoin de la saisir.
const vercelUrl = data.VERCEL_PROJECT_PRODUCTION_URL ?? data.VERCEL_URL;
const appUrl = data.APP_URL ?? (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000');
const apiPublicUrl = data.API_PUBLIC_URL ?? appUrl;
const parsed = {
  ...data,
  PLATFORM: platform,
  SERVERLESS: serverless,
  APP_URL: appUrl,
  API_PUBLIC_URL: apiPublicUrl,
  // Interface et API sur deux domaines (interface statique + API Supabase) : cookies « SameSite=None; Partitioned » et CORS restreint à l'interface.
  CROSS_SITE: new URL(appUrl).origin !== new URL(apiPublicUrl).origin,
  // Sans serveur : pas de Redis obligatoire (files et fichiers en base) ; un REDIS_URL fourni reste utilisé pour le cache.
  REDIS_URL: data.REDIS_URL ?? (serverless ? undefined : 'redis://localhost:6379'),
  // Chaque fonction Vercel garde peu de connexions : le pooler de Neon fait le reste.
  DB_POOL_MAX: data.DB_POOL_MAX ?? (serverless ? 3 : 20),
  QUEUE_DRIVER: (serverless ? 'postgres' : 'bullmq') as 'postgres' | 'bullmq',
  STORAGE_DRIVER: (serverless ? 'postgres' : 'disk') as 'postgres' | 'disk',
};
if (parsed.NODE_ENV === 'production' && /^0+$/.test(parsed.ENCRYPTION_KEY)) {
  throw new Error('ENCRYPTION_KEY doit être définie en production (openssl rand -hex 32).');
}
export const config = parsed;
export const isProd = config.NODE_ENV === 'production';
