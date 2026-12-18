import { existsSync } from 'node:fs';
import { z } from 'zod';

// Carga apps/api/.env en desarrollo (en Railway las variables llegan del entorno).
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const boolFromString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ message: 'DATABASE_URL es obligatoria (mira .env.example)' }),
  REDIS_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
  /** Minutos de vida del token de acceso */
  JWT_ACCESS_TTL_MIN: z.coerce.number().int().positive().default(15),
  /** Días de vida de la sesión (refresh token) */
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  FEATURE_APPLE_LOGIN: boolFromString,
  /** ID de cliente OAuth de tipo "Aplicación web" de Google Cloud. Vacío = inicio con Google desactivado. */
  GOOGLE_WEB_CLIENT_ID: z.string().optional(),
  PLANTNET_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  /** Modelo de Claude para las fichas y el diagnóstico */
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5-5'),
  /** Modelo para fichas y guías de Crianza (se guardan y se reutilizan). Si falla, se usa ANTHROPIC_MODEL. */
  ANTHROPIC_MODEL_CONTENT: z.string().default('claude-haiku-5-5'),
  /** Emails (separados por comas) que tienen Premium gratis mientras estén en la lista */
  PREMIUM_FREE_EMAILS: z.string().default(''),
  /** Emails de administración (separados por comas): ven "Conexión con el servidor" en Perfil */
  ADMIN_EMAILS: z.string().default(''),
  /* ---------- Aviso de actualización (versionCode de Android) ---------- */
  /** Último versionCode publicado en Play Store. Las versiones más antiguas ven "Hay una versión nueva". 0 = no avisar */
  APP_LATEST_VERSION: z.coerce.number().int().min(0).default(0),
  /** Por debajo de este versionCode la actualización es obligatoria. 0 = nunca */
  APP_MIN_VERSION: z.coerce.number().int().min(0).default(0),
  /** Texto opcional del aviso, p. ej. "Nuevo: plan Recién llegada" */
  APP_UPDATE_MESSAGE: z.string().optional(),
  /** Identificaciones por foto por usuario y día */
  IDENTIFY_DAILY_LIMIT: z.coerce.number().int().positive().default(10),
  /** Diagnósticos de salud por usuario y día */
  DIAGNOSE_DAILY_LIMIT: z.coerce.number().int().positive().default(3),
  /** Guías de crianza nuevas (especie + método) que cada persona puede pedir al día */
  GUIDE_DAILY_LIMIT: z.coerce.number().int().positive().default(10),
  /** Veces al día que cada persona puede pedir a la IA en qué etapa está una crianza ya empezada (con fotos) */
  STAGE_DETECT_DAILY_LIMIT: z.coerce.number().int().positive().default(5),
  /* ---------- Pagos (RevenueCat + Google Play) ---------- */
  /** false = todo como antes (solo el límite diario). true = 3 revisiones gratis al mes + Premium + paquetes. */
  BILLING_ENABLED: boolFromString,
  /** Emails (separados por comas) que ven los pagos aunque BILLING_ENABLED sea false: para probar compras */
  BILLING_TEST_EMAILS: z.string().default(''),
  /** Clave secreta de RevenueCat (empieza por sk_). Solo en Railway, nunca en la app. */
  REVENUECAT_SECRET_KEY: z.string().optional(),
  /** El mismo texto que pongas en RevenueCat → Webhooks → Authorization header */
  REVENUECAT_WEBHOOK_AUTH: z.string().optional(),
  /** Identificador del "entitlement" de Premium en RevenueCat */
  REVENUECAT_ENTITLEMENT: z.string().default('plus'),
  /** Solo para pruebas; normalmente vacío */
  REVENUECAT_API_URL: z.string().default('https://api.revenuecat.com/v1'),
  /** Paquetes de revisiones: "id_producto:revisiones", separados por comas */
  BILLING_PACKS: z.string().default('revisiones_10:10'),
  /** Revisiones de salud gratis al mes (sin Premium) */
  FREE_DIAGNOSES_PER_MONTH: z.coerce.number().int().min(0).default(3),
  /** Revisiones al día con Premium (uso razonable) */
  PREMIUM_DIAGNOSE_DAILY_LIMIT: z.coerce.number().int().positive().default(5),
  /* Fotos en Cloudflare R2. Si faltan, se guardan en el disco del servidor (UPLOADS_DIR). */
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  /** Solo para pruebas con otro servicio compatible con S3; normalmente vacío */
  R2_ENDPOINT: z.string().optional(),
  /** Token de acceso de Expo para enviar push (opcional; solo si activas "push security" en expo.dev) */
  EXPO_ACCESS_TOKEN: z.string().optional(),
  /** Segundos que se esperan para juntar varias acciones en un solo aviso ("Ana regó 3 plantas") */
  PUSH_BATCH_SECONDS: z.coerce.number().int().min(0).default(60),
  /** URL pública del API sin /v1 (p. ej. https://xxx.up.railway.app). Con ella, las invitaciones llevan un enlace https que se puede pulsar en WhatsApp. */
  PUBLIC_URL: z.string().optional(),
  /** Email de contacto para la política de privacidad y el borrado de cuentas */
  SUPPORT_EMAIL: z.string().optional(),
  /** Carpeta para las fotos cuando no hay R2 configurado */
  UPLOADS_DIR: z.string().default('uploads'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Variables de entorno no válidas:\n${problems}`);
  }
  return parsed.data;
}

/** Configuración validada al arrancar. Si falta algo, el API no arranca y dice qué. */
export const env = loadEnv();
