import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().default('postgres://kolo:kolo_dev_pw@localhost:5432/kolo_crm'),
  DB_POOL_MAX: z.coerce.number().default(20),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  APP_URL: z.string().default('http://localhost:3000'),
  API_PUBLIC_URL: z.string().default('http://localhost:3000'),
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

// Valeurs nettoyées : espaces et retours à la ligne collés par erreur retirés, champ vide = non défini.
const raw = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined]));
const result = Env.safeParse(raw);
if (!result.success) {
  const vars = result.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Configuration invalide : ${vars}. ENCRYPTION_KEY doit faire au moins 32 caractères, sans espace (openssl rand -hex 32 ou bouton « Generate » de Render).`);
}
const parsed = result.data;
if (parsed.NODE_ENV === 'production' && /^0+$/.test(parsed.ENCRYPTION_KEY)) {
  throw new Error('ENCRYPTION_KEY doit être définie en production (openssl rand -hex 32).');
}
export const config = parsed;
export const isProd = config.NODE_ENV === 'production';
