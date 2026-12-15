import { loc } from './i18n.js';
/**
 * Catálogos compartidos entre la app y el API.
 * Los `value` se guardan en la base de datos; los `label` se muestran en la app.
 */

export const PLANT_CATEGORIES = [
  { value: 'ferns', label: 'Helechos', en: 'Ferns' },
  { value: 'cacti', label: 'Cactáceas', en: 'Cacti' },
  { value: 'succulents', label: 'Suculentas', en: 'Succulents' },
  { value: 'aroids', label: 'Aroides', en: 'Aroids' },
  { value: 'palms', label: 'Palmeras', en: 'Palms' },
  { value: 'orchids', label: 'Orquídeas', en: 'Orchids' },
  { value: 'herbs', label: 'Aromáticas', en: 'Herbs' },
  { value: 'vegetables', label: 'Hortalizas', en: 'Vegetables' },
  { value: 'fruit', label: 'Frutales', en: 'Fruit trees' },
  { value: 'seasonal_flowers', label: 'Flores de temporada', en: 'Seasonal flowers' },
  { value: 'bonsai', label: 'Bonsái', en: 'Bonsai' },
  { value: 'carnivorous', label: 'Carnívoras', en: 'Carnivorous' },
  { value: 'bulbs', label: 'Bulbos', en: 'Bulbs' },
  { value: 'climbers', label: 'Trepadoras', en: 'Climbers' },
  { value: 'trees_shrubs', label: 'Árboles y arbustos', en: 'Trees and shrubs' },
  { value: 'bromeliads', label: 'Bromelias', en: 'Bromeliads' },
] as const;

export const PLANT_LOCATIONS = [
  { value: 'indoor', label: 'Interior', en: 'Indoors' },
  { value: 'outdoor', label: 'Exterior', en: 'Outdoors' },
  { value: 'indoor_night_outdoor_day', label: 'Fuera de día, dentro de noche', en: 'Outside by day, inside at night' },
] as const;

export const LIGHT_LEVELS = [
  { value: 'full_sun', label: 'Sol directo todo el día', en: 'Full sun all day', hint: 'Más de 6 h de sol', hintEn: 'More than 6 h of sun' },
  { value: 'partial_sun', label: 'Sol parcial', en: 'Partial sun', hint: '2–4 h de sol directo', hintEn: '2–4 h of direct sun' },
  { value: 'bright_indirect', label: 'Luz brillante indirecta', en: 'Bright indirect light', hint: 'Cerca de ventana, sin sol directo', hintEn: 'Near a window, no direct sun' },
  { value: 'low', label: 'Poca luz', en: 'Low light', hint: 'Lejos de ventanas', hintEn: 'Far from windows' },
] as const;

export const POT_MATERIALS = [
  { value: 'terracotta', label: 'Terracota', en: 'Terracotta' },
  { value: 'plastic', label: 'Plástico', en: 'Plastic' },
  { value: 'glazed_ceramic', label: 'Cerámica esmaltada', en: 'Glazed ceramic' },
  { value: 'fabric', label: 'Tela', en: 'Fabric' },
  { value: 'other', label: 'Otro', en: 'Other' },
] as const;

export const POT_SHAPES = [
  { value: 'round', label: 'Redonda', en: 'Round' },
  { value: 'rectangular', label: 'Rectangular', en: 'Rectangular' },
] as const;

export const SOIL_TYPES = [
  { value: 'universal', label: 'Universal', en: 'All-purpose' },
  { value: 'cactus', label: 'Cactus y suculentas', en: 'Cactus and succulent' },
  { value: 'aroid', label: 'Aroides (aireado)', en: 'Aroid (chunky)' },
  { value: 'peat', label: 'Turba', en: 'Peat' },
  { value: 'orchid_bark', label: 'Corteza de orquídea', en: 'Orchid bark' },
  { value: 'custom', label: 'Mezcla propia', en: 'My own mix' },
  { value: 'unknown', label: 'No lo sé', en: 'I don\'t know' },
] as const;

export const OVERWATERING_GUARDS = [
  { value: 'drainage_holes', label: 'Agujeros de drenaje', en: 'Drainage holes' },
  { value: 'drainage_layer', label: 'Capa de drenaje', en: 'Drainage layer' },
  { value: 'airy_substrate', label: 'Sustrato aireado', en: 'Airy substrate' },
  { value: 'terracotta_pot', label: 'Maceta de terracota', en: 'Terracotta pot' },
  { value: 'finger_test', label: 'Compruebo con el dedo', en: 'I check with my finger' },
  { value: 'self_watering', label: 'Macetero con autorriego', en: 'Self-watering pot' },
  { value: 'none', label: 'Nada', en: 'Nothing' },
] as const;

/** Señales de que una planta necesita trasplante, con cómo comprobarlas. */
export const REPOT_SIGNS = [
  { value: 'roots_out', label: 'Salen raíces por los agujeros', en: 'Roots coming out of the holes', hint: 'Mira la base de la maceta: raíces asomando o enredadas por fuera.', hintEn: 'Check the bottom of the pot: roots poking out or tangled outside.' },
  { value: 'roots_top', label: 'Se ven raíces en la superficie', en: 'Roots showing on the surface', hint: 'Raíces gruesas por encima de la tierra o levantándola.', hintEn: 'Thick roots above the soil or pushing it up.' },
  { value: 'water_through', label: 'El agua sale por abajo al momento', en: 'Water runs straight through', hint: 'Al regar, el agua atraviesa en segundos sin empapar la tierra.', hintEn: 'When you water, it drains in seconds without soaking the soil.' },
  { value: 'dries_fast', label: 'La tierra se seca en 1–2 días', en: 'Soil dries out in 1–2 days', hint: 'Aunque riegues bien, a los 1–2 días ya está seca a 3 cm.', hintEn: 'Even after a good watering, it is dry 3 cm down within 1–2 days.' },
  { value: 'root_bound', label: 'El cepellón es un bloque de raíces', en: 'The root ball is a solid block of roots', hint: 'Si la sacas con cuidado, casi no se ve tierra: solo raíces dando vueltas.', hintEn: 'If you ease it out, you barely see soil: just roots circling around.' },
  { value: 'pot_tipping', label: 'La maceta se vuelca, deforma o agrieta', en: 'The pot tips over, bulges or cracks', hint: 'La planta pesa más que la maceta o las raíces la están empujando.', hintEn: 'The plant is heavier than the pot or the roots are pushing it out.' },
  { value: 'stalled', label: 'Ha dejado de crecer en su época', en: 'It stopped growing in its growing season', hint: 'En primavera o verano no saca hojas nuevas aunque tenga luz y abono.', hintEn: 'No new leaves in spring or summer despite light and fertilizer.' },
  { value: 'old_soil', label: 'La tierra está dura o con costra blanca', en: 'Soil is hard or has a white crust', hint: 'Compactada, se separa de las paredes o tiene sales blancas arriba.', hintEn: 'Compacted, pulling away from the sides, or with white salts on top.' },
] as const;
export type RepotSign = (typeof REPOT_SIGNS)[number]['value'];

export const LAST_REPOT_OPTIONS = [
  { value: 'this_month', label: 'Este mes', en: 'This month', daysAgo: 15 },
  { value: '1_6_months', label: 'Hace 1–6 meses', en: '1–6 months ago', daysAgo: 105 },
  { value: '6_12_months', label: 'Hace 6–12 meses', en: '6–12 months ago', daysAgo: 270 },
  { value: 'over_year', label: 'Hace más de un año', en: 'Over a year ago', daysAgo: 450 },
  { value: 'unknown', label: 'Nunca / no lo sé', en: 'Never / I don\'t know', daysAgo: null },
] as const;

export const LAST_WATER_OPTIONS = [
  { value: 'today', label: 'Hoy', en: 'Today', daysAgo: 0 },
  { value: 'yesterday', label: 'Ayer', en: 'Yesterday', daysAgo: 1 },
  { value: '2_3_days', label: 'Hace 2–3 días', en: '2–3 days ago', daysAgo: 2 },
  { value: 'week', label: 'Hace una semana', en: 'A week ago', daysAgo: 7 },
  { value: 'more', label: 'Hace más', en: 'Longer ago', daysAgo: 14 },
  { value: 'unknown', label: 'No lo sé', en: 'I don\'t know', daysAgo: null },
] as const;

export const CARE_EVENT_TYPES = [
  'water',
  'fertilize',
  'repot',
  'prune',
  'snooze',
  'move_inside',
  'move_outside',
] as const;

export const SNOOZE_DAYS = [1, 2, 3, 5, 7] as const;

export const GARDEN_ROLES = ['owner', 'editor', 'viewer'] as const;

type Values<T extends readonly { value: string }[]> = T[number]['value'];

export type PlantCategory = Values<typeof PLANT_CATEGORIES>;
export type PlantLocation = Values<typeof PLANT_LOCATIONS>;
export type LightLevel = Values<typeof LIGHT_LEVELS>;
export type PotMaterial = Values<typeof POT_MATERIALS>;
export type PotShape = Values<typeof POT_SHAPES>;
export type SoilType = Values<typeof SOIL_TYPES>;
export type OverwateringGuard = Values<typeof OVERWATERING_GUARDS>;
export type LastRepotOption = Values<typeof LAST_REPOT_OPTIONS>;
export type LastWaterOption = Values<typeof LAST_WATER_OPTIONS>;
export type CareEventType = (typeof CARE_EVENT_TYPES)[number];
export type GardenRole = (typeof GARDEN_ROLES)[number];

/** Devuelve solo los `value` de un catálogo, como tupla para z.enum. */
export function valuesOf<T extends readonly { value: string }[]>(
  catalog: T,
): [Values<T>, ...Values<T>[]] {
  return catalog.map((item) => item.value) as [Values<T>, ...Values<T>[]];
}

/** Busca la etiqueta en español de un valor de catálogo. */
export function labelOf<T extends readonly { value: string; label: string }[]>(
  catalog: T,
  value: string,
): string {
  const item = catalog.find((i) => i.value === value);
  return item ? loc(item) : value;
}
