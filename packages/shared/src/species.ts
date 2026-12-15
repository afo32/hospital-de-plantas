import { z } from 'zod';
import { m, tr } from './i18n.js';
import { PLANT_CATEGORIES, valuesOf } from './catalog.js';

/* ---------- Resultados de búsqueda e identificación ---------- */

/** Una especie tal como aparece en listas (búsqueda, categorías, identificación). */
export const speciesSummarySchema = z.object({
  /** id en nuestra base de datos; null si aún no se ha guardado (resultado externo) */
  id: z.uuid().nullable(),
  scientificName: z.string(),
  commonName: z.string().nullable(),
  family: z.string().nullable(),
  imageUrl: z.string().nullable(),
  category: z.string().nullable(),
  gbifKey: z.number().int().nullable(),
});
export type SpeciesSummary = z.infer<typeof speciesSummarySchema>;

export const speciesSearchQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(valuesOf(PLANT_CATEGORIES)).optional(),
});
export type SpeciesSearchQuery = z.infer<typeof speciesSearchQuerySchema>;

export const speciesSearchResponseSchema = z.object({
  results: z.array(speciesSummarySchema),
});
export type SpeciesSearchResponse = z.infer<typeof speciesSearchResponseSchema>;

/** Órganos que acepta Pl@ntNet para cada foto. */
export const PHOTO_ORGANS = [
  { value: 'auto', label: 'Planta entera', en: 'Whole plant' },
  { value: 'leaf', label: 'Hoja', en: 'Leaf' },
  { value: 'flower', label: 'Flor', en: 'Flower' },
  { value: 'fruit', label: 'Fruto', en: 'Fruit' },
  { value: 'bark', label: 'Tallo / corteza', en: 'Stem / bark' },
] as const;
export type PhotoOrgan = (typeof PHOTO_ORGANS)[number]['value'];

/** Fotos para identificar: JPEG en base64 (sin el prefijo data:), una por órgano. */
export const identifyRequestSchema = z.object({
  photos: z
    .array(
      z.object({
        base64: z.string().min(100, m('Foto vacía', 'Empty photo')).max(14_000_000, m('Foto demasiado grande', 'Photo too large')),
        organ: z.enum(['auto', 'leaf', 'flower', 'fruit', 'bark']),
      }),
    )
    .min(1, m('Añade al menos una foto de la planta.', 'Add at least one photo of the plant.'))
    .max(5, m('Como máximo 5 fotos.', 'Up to 5 photos.')),
});
export type IdentifyRequest = z.infer<typeof identifyRequestSchema>;

export const identifyCandidateSchema = speciesSummarySchema.extend({
  /** Probabilidad 0–1 */
  score: z.number(),
});
export type IdentifyCandidate = z.infer<typeof identifyCandidateSchema>;

export const identifyResponseSchema = z.object({
  candidates: z.array(identifyCandidateSchema),
  /** Identificaciones que te quedan hoy */
  remainingToday: z.number().int(),
});
export type IdentifyResponse = z.infer<typeof identifyResponseSchema>;

/** Guarda (o encuentra) una especie elegida de una lista para poder abrir su ficha. */
export const resolveSpeciesSchema = z.object({
  scientificName: z.string().trim().min(2).max(120),
  commonName: z.string().trim().max(80).nullish(),
  family: z.string().trim().max(80).nullish(),
  imageUrl: z.url().nullish(),
  gbifKey: z.number().int().nullish(),
});
export type ResolveSpeciesInput = z.infer<typeof resolveSpeciesSchema>;

/* ---------- Ficha Info (generada con IA) ---------- */

export const DIFFICULTY_LEVELS = [
  { value: 'easy', label: 'Fácil', en: 'Easy' },
  { value: 'medium', label: 'Media', en: 'Medium' },
  { value: 'hard', label: 'Difícil', en: 'Hard' },
] as const;

export const TOXICITY_LEVELS = [
  { value: 'none', label: 'No tóxica', en: 'Non-toxic' },
  { value: 'mild', label: 'Levemente tóxica', en: 'Mildly toxic' },
  { value: 'toxic', label: 'Tóxica', en: 'Toxic' },
  { value: 'severe', label: 'Muy tóxica', en: 'Highly toxic' },
  { value: 'unknown', label: 'Sin datos fiables', en: 'No reliable data' },
] as const;

export const WATER_STYLES = [
  { value: 'keep_moist', label: 'Mantener húmedo', en: 'Keep moist' },
  { value: 'dry_top_2cm', label: 'Dejar secar los 2 cm de arriba', en: 'Let the top 2 cm dry out' },
  { value: 'dry_top_half', label: 'Dejar secar la mitad del sustrato', en: 'Let half the soil dry out' },
  { value: 'dry_fully', label: 'Dejar secar del todo', en: 'Let it dry out completely' },
] as const;

const section = z.object({
  /** Texto en párrafos. Las líneas que empiezan por "- " son viñetas y "1. " pasos numerados. */
  body: z.string(),
});

/** Ficha completa. Cada campo de texto está en español. */
export const speciesProfileSchema = z.object({
  commonNames: z.array(z.string()).describe('Nombres comunes en español, el más usado primero'),
  category: z.enum(valuesOf(PLANT_CATEGORIES)).describe('Categoría de la app que mejor encaja'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  difficultyReason: z.string().describe('Una frase: por qué es fácil o difícil'),
  quickFacts: z.object({
    watering: z.string().describe('Frecuencia orientativa y estilo de riego, en una frase corta'),
    sunType: z.string().describe('Sol directo, semisombra, luz indirecta o sombra, con horas'),
    lightLux: z.object({ min: z.number(), ideal: z.number(), max: z.number() }),
    plantType: z.string().describe('Herbácea perenne, suculenta, trepadora, árbol…'),
    matureSize: z.string().describe('Altura y anchura adultas en cm, en maceta y en suelo'),
    sunExposure: z.string(),
    soilType: z.string(),
    soilPh: z.string().describe('Rango, p. ej. "5,5–7,0 (ligeramente ácido a neutro)"'),
    bloomTime: z.string().describe('Meses de floración en el hemisferio norte, o "No florece en interior"'),
    colors: z.string().describe('Colores de flor y hoja'),
    hardinessZones: z.string().describe('Zonas USDA'),
    minTempC: z.number().describe('Temperatura mínima que soporta, en °C'),
    nativeArea: z.string(),
    toxicityHumans: z.object({
      level: z.enum(['none', 'mild', 'toxic', 'severe', 'unknown']),
      details: z.string().describe('Partes tóxicas y síntomas, o por qué no lo es'),
    }),
    toxicityPets: z
      .array(
        z.object({
          animal: z.string().describe('Perros, gatos, caballos, aves, conejos, roedores…'),
          level: z.enum(['none', 'mild', 'toxic', 'severe', 'unknown']),
          symptoms: z.string(),
        }),
      )
      .describe('Una entrada por animal doméstico relevante, al menos perros y gatos'),
  }),
  sections: z.object({
    description: section,
    howToGrow: section,
    containerGardening: section,
    fromSeed: section,
    light: section,
    soil: section,
    water: section,
    temperatureHumidity: section,
    fertilizer: section,
    propagation: section,
    varieties: section,
    pestsDiseases: section,
    harvest: section,
    pruning: section,
    herbalism: section,
  }),
  herbalism: z.object({
    edible: z.boolean().describe('true solo si es comestible con seguridad y sin confusión posible'),
    usableForTea: z.boolean(),
    warning: z.string().describe('Advertencia de seguridad que se muestra siempre'),
  }),
  /** Parámetros numéricos para el motor de cuidado (fase 4). */
  care: z.object({
    tempMinC: z.number(),
    tempIdealMinC: z.number(),
    tempIdealMaxC: z.number(),
    tempMaxC: z.number(),
    frostTolerant: z.boolean(),
    luxMin: z.number(),
    luxIdeal: z.number(),
    luxMax: z.number(),
    waterStyle: z.enum(['keep_moist', 'dry_top_2cm', 'dry_top_half', 'dry_fully']),
    baseWaterDays: z.number().describe('Días entre riegos en interior, verano, maceta de plástico de 15 cm, luz media'),
    humidityMinPct: z.number(),
    fertilizeEveryDays: z.number().describe('Días entre abonados en época de crecimiento; 0 si no necesita'),
    growingMonths: z.array(z.number()).describe('Meses de crecimiento activo en el hemisferio norte (1–12)'),
    repotEveryMonths: z.number(),
    rootGrowth: z.enum(['slow', 'medium', 'fast']),
    matureHeightCm: z.number(),
  }),
});
export type SpeciesProfile = z.infer<typeof speciesProfileSchema>;
export type SpeciesCare = SpeciesProfile['care'];

/** Títulos de las secciones desplegables, en el orden en que se muestran. */
export const PROFILE_SECTIONS: readonly { key: keyof SpeciesProfile['sections']; title: string }[] = [
  {
    key: 'description',
    get title() {
      return tr('Descripción general', 'Overview');
    },
  },
  {
    key: 'howToGrow',
    get title() {
      return tr('Cómo cultivar', 'How to grow');
    },
  },
  {
    key: 'containerGardening',
    get title() {
      return tr('Jardinería en macetas', 'Container gardening');
    },
  },
  {
    key: 'fromSeed',
    get title() {
      return tr('Cultivar desde semilla', 'Growing from seed');
    },
  },
  {
    key: 'light',
    get title() {
      return tr('Luz: interior y exterior', 'Light: indoors and outdoors');
    },
  },
  {
    key: 'soil',
    get title() {
      return tr('Suelo', 'Soil');
    },
  },
  {
    key: 'water',
    get title() {
      return tr('Agua', 'Water');
    },
  },
  {
    key: 'temperatureHumidity',
    get title() {
      return tr('Temperatura y humedad', 'Temperature and humidity');
    },
  },
  {
    key: 'fertilizer',
    get title() {
      return tr('Fertilizante', 'Fertilizer');
    },
  },
  {
    key: 'propagation',
    get title() {
      return tr('Propagación', 'Propagation');
    },
  },
  {
    key: 'varieties',
    get title() {
      return tr('Variedades', 'Varieties');
    },
  },
  {
    key: 'pestsDiseases',
    get title() {
      return tr('Plagas y enfermedades', 'Pests and diseases');
    },
  },
  {
    key: 'harvest',
    get title() {
      return tr('Cosecha', 'Harvest');
    },
  },
  {
    key: 'pruning',
    get title() {
      return tr('Poda', 'Pruning');
    },
  },
  {
    key: 'herbalism',
    get title() {
      return tr('Herborismo y usos', 'Herbal uses');
    },
  },
];

export const PROFILE_STATUSES = ['ready', 'generating', 'failed', 'unavailable'] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];

export const speciesDetailSchema = z.object({
  species: speciesSummarySchema.extend({ id: z.uuid(), commonNames: z.array(z.string()) }),
  profileStatus: z.enum(PROFILE_STATUSES),
  /** Ficha sin los parámetros del motor (`care`), que viajan aparte cuando hacen falta */
  profile: speciesProfileSchema.omit({ care: true }).nullable(),
  /** Mensaje para el usuario si la ficha no se pudo generar */
  message: z.string().nullable(),
});
export type SpeciesDetail = z.infer<typeof speciesDetailSchema>;
