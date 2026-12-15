import { z } from 'zod';
import { m, tr } from './i18n.js';
import {
  CARE_EVENT_TYPES,
  LAST_REPOT_OPTIONS,
  LAST_WATER_OPTIONS,
  LIGHT_LEVELS,
  OVERWATERING_GUARDS,
  PLANT_LOCATIONS,
  POT_MATERIALS,
  POT_SHAPES,
  SNOOZE_DAYS,
  SOIL_TYPES,
  valuesOf,
} from './catalog.js';

/* ---------- Autenticación (fase 2) ---------- */

export const registerSchema = z.object({
  email: z.email(m('Email no válido', 'Invalid email')).toLowerCase(),
  password: z.string().min(8, m('La contraseña necesita al menos 8 caracteres', 'Your password needs at least 8 characters')).max(128),
  name: z.string().trim().min(1, m('Dinos cómo te llamas', 'Tell us your name')).max(60),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email(m('Email no válido', 'Invalid email')).toLowerCase(),
  password: z.string().min(1, m('Escribe tu contraseña', 'Enter your password')),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

/* ---------- Alta de planta: cuestionario (fase 4) ---------- */

export const addPlantSchema = z
  .object({
    speciesId: z.uuid(),
    nickname: z.string().trim().max(40).optional(),
    photoUrl: z.url().optional(),
    location: z.enum(valuesOf(PLANT_LOCATIONS)),
    room: z.string().trim().max(40).optional(),
    lightLevel: z.enum(valuesOf(LIGHT_LEVELS)),
    lightLux: z.number().int().min(0).max(150_000).optional(),
    potShape: z.enum(valuesOf(POT_SHAPES)),
    potDiameterCm: z.number().min(3).max(200),
    potLengthCm: z.number().min(3).max(300).optional(),
    potHeightCm: z.number().min(3).max(200),
    potMaterial: z.enum(valuesOf(POT_MATERIALS)),
    hasDrainage: z.boolean(),
    soilType: z.enum(valuesOf(SOIL_TYPES)),
    overwateringGuard: z.array(z.enum(valuesOf(OVERWATERING_GUARDS))).min(1),
    lastRepotted: z.enum(valuesOf(LAST_REPOT_OPTIONS)),
    lastWatered: z.enum(valuesOf(LAST_WATER_OPTIONS)),
    plantHeightCm: z.number().min(1).max(2000).optional(),
    plantWidthCm: z.number().min(1).max(2000).optional(),
    /** La acaba de comprar o traer a casa: activa el plan "Recién llegada" */
    justBought: z.boolean().optional(),
  })
  .refine((v) => v.potShape === 'round' || v.potLengthCm !== undefined, {
    error: () => tr('Para macetas rectangulares indica el largo', 'For rectangular pots, enter the length'),
    path: ['potLengthCm'],
  });
export type AddPlantInput = z.infer<typeof addPlantSchema>;

/* ---------- Tareas y eventos (fase 4) ---------- */

export const careEventSchema = z.object({
  type: z.enum(CARE_EVENT_TYPES),
  amountMl: z.number().int().positive().optional(),
  doneAt: z.iso.datetime().optional(),
});
export type CareEventInput = z.infer<typeof careEventSchema>;

export const snoozeSchema = z.object({
  days: z
    .number()
    .int()
    .refine((d) => (SNOOZE_DAYS as readonly number[]).includes(d), {
      error: () => tr(`Solo se puede posponer ${SNOOZE_DAYS.join(', ')} días`, `You can only snooze ${SNOOZE_DAYS.join(', ')} days`),
    }),
});
export type SnoozeInput = z.infer<typeof snoozeSchema>;

/* ---------- Salud del API ---------- */

export const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  version: z.string(),
  database: z.enum(['up', 'down']),
  time: z.string(),
});
export type HealthResponse = z.infer<typeof healthSchema>;

/* ---------- Usuario y sesión (fase 2) ---------- */

export const publicUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string().nullable(),
  city: z.string().nullable(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  timezone: z.string(),
  reminderHour: z.number().int(),
  notifyWater: z.boolean(),
  notifyCare: z.boolean(),
  notifyWeather: z.boolean(),
  /** Avisos push de lo que hacen otras personas en tus jardines compartidos */
  notifyGarden: z.boolean().default(true),
  /** Jardín activo (el que se ve en "Mi jardín") */
  defaultGardenId: z.uuid().nullable(),
  /** Administrador (ADMIN_EMAILS del servidor): ve herramientas internas como el estado del servidor */
  isAdmin: z.boolean().default(false),
  /** Idioma guardado en la cuenta */
  language: z.enum(['es', 'en']).default('es'),
  /** Jardines a los que perteneces */
  gardens: z
    .array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        role: z.enum(['owner', 'editor', 'viewer']),
        /** Nombre del dueño, para distinguir "Mi jardín" de Juan del tuyo */
        ownerName: z.string().nullable().default(null),
      }),
    )
    .default([]),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

export const authResponseSchema = authTokensSchema.extend({
  user: publicUserSchema,
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    reminderHour: z.number().int().min(0).max(23).optional(),
    notifyWater: z.boolean().optional(),
    notifyCare: z.boolean().optional(),
    notifyWeather: z.boolean().optional(),
    notifyGarden: z.boolean().optional(),
    /** Cambiar el jardín que se ve en "Mi jardín" */
    activeGardenId: z.uuid().optional(),
    /** Ubicación: se guarda redondeada a ~1 km (no hace falta más para el clima) */
    lat: z.number().min(-90).max(90).nullable().optional(),
    lon: z.number().min(-180).max(180).nullable().optional(),
    city: z.string().trim().max(80).nullable().optional(),
    timezone: z.string().max(60).optional(),
    /** Idioma de la app: textos del servidor, avisos y contenido de la IA */
    language: z.enum(['es', 'en']).optional(),
  })
  .refine((v) => (v.lat === undefined) === (v.lon === undefined), {
    error: () => tr('Envía latitud y longitud juntas', 'Send latitude and longitude together'),
    path: ['lat'],
  });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** Forma de los errores del API: `message` listo para mostrar al usuario. */
export const apiErrorSchema = z.object({
  statusCode: z.number(),
  message: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

/* ---------- Inicio con Google (fase 2) ---------- */

export const googleSignInSchema = z.object({
  /** idToken que devuelve Google Sign-In en el móvil */
  idToken: z.string().min(20),
});
export type GoogleSignInInput = z.infer<typeof googleSignInSchema>;

/* ---------- Versión de la app ---------- */

/** GET /v1/app-version: para avisar de que hay una versión nueva en Play Store. */
export const appVersionSchema = z.object({
  /** Último versionCode publicado (0 = no avisar) */
  latest: z.number().int(),
  /** Versiones por debajo de esta deben actualizar sí o sí (0 = ninguna) */
  minimum: z.number().int(),
  /** Texto opcional con lo nuevo */
  message: z.string().nullable(),
});
export type AppVersion = z.infer<typeof appVersionSchema>;
