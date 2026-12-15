import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { PLANT_CATEGORIES, speciesProfileSchema, type SpeciesProfile } from '@hdp/shared';
import { z } from 'zod';
import { askStructured, languageRule } from '../../ai/ask.js';
import { env } from '../../config/env.js';

const SYSTEM_PROMPT = `Eres un horticultor y botánico experto que escribe fichas de cuidado de plantas para una app en español de España.

Reglas:
- Escribe en español claro, cercano y concreto. Nada de generalidades: da cifras (cm, °C, días, litros, lux, pH, proporciones de sustrato).
- Si una sección no aplica (p. ej. cosecha en una planta ornamental), dilo en una frase y explica por qué.
- Formato de cada sección de texto: párrafos cortos. Usa "- " al inicio de línea para viñetas y "1. ", "2. "... para pasos.
- "light" (Luz: interior y exterior): dónde ponerla en casa (orientación de ventana, distancia al cristal), si puede vivir fuera, en qué meses y a partir de qué temperaturas, y si conviene sacarla de día y meterla de noche.
- "fromSeed" (Cultivar desde semilla): MUY detallado y en pasos numerados: dónde conseguir semillas, tratamiento previo (remojo, escarificación, estratificación en frío con días y °C), sustrato de semillero, profundidad de siembra en mm, temperatura y humedad de germinación, días hasta germinar, luz, cuándo repicar (nº de hojas verdaderas), aclimatación y época de siembra. Si casi no se propaga por semilla, dilo y explica la alternativa.
- "herbalism" (Herborismo y usos): usos culinarios, en infusión y tradicionales, partes usadas y cómo prepararlas. Si es tóxica o existen especies tóxicas parecidas, dilo PRIMERO y no recomiendes consumirla. Nunca hagas afirmaciones médicas; habla de "uso tradicional".
- Toxicidad: sé prudente. Si hay dudas, usa "unknown" y dilo. Incluye siempre perros y gatos; añade otros animales si son relevantes.
- Los datos numéricos de cuidado deben ser coherentes con el texto. Meses en el hemisferio norte.
- La "category" debe ser una de: ${PLANT_CATEGORIES.map((c) => `${c.value} (${c.label})`).join(', ')}.`;

/* La ficha se pide en 5 partes en paralelo: la API limita el tamaño de un esquema de salida estructurada. */
const shape = speciesProfileSchema.shape;

const quick = shape.quickFacts.shape;

const factsPart = z.object({
  commonNames: shape.commonNames,
  category: shape.category,
  difficulty: shape.difficulty,
  difficultyReason: shape.difficultyReason,
  quickFacts: shape.quickFacts.omit({ toxicityHumans: true, toxicityPets: true }),
});

const toxicityPart = z.object({
  toxicityHumans: quick.toxicityHumans,
  toxicityPets: quick.toxicityPets,
});

const carePart = z.object({
  herbalism: shape.herbalism,
  care: shape.care,
});

const text = (d: string) => z.string().describe(d);

const sectionsA = z.object({
  description: text('Descripción general'),
  howToGrow: text('Cómo cultivar'),
  containerGardening: text('Jardinería en macetas: tamaño y material de maceta, drenaje, mezcla de sustrato con proporciones'),
  fromSeed: text('Cultivar desde semilla, en pasos numerados y muy detallado'),
  light: text('Luz: interior y exterior'),
  soil: text('Suelo'),
  water: text('Agua: frecuencia, cantidad, tipo de agua y señales de exceso o falta'),
  temperatureHumidity: text('Temperatura y humedad'),
});

const sectionsB = z.object({
  fertilizer: text('Fertilizante: NPK, frecuencia y dosis'),
  propagation: text('Propagación: métodos y pasos'),
  varieties: text('Variedades o cultivares más comunes'),
  pestsDiseases: text('Plagas y enfermedades: síntoma, causa y tratamiento'),
  harvest: text('Cosecha'),
  pruning: text('Poda'),
  herbalism: text('Herborismo y usos'),
});

export type GeneratorInput = {
  scientificName: string;
  family: string | null;
  knownCommonNames: string[];
  /** Idioma en que se escribe la ficha */
  lang: 'es' | 'en';
};

/** Genera la ficha completa de una especie con Claude, validada con el esquema compartido. */
@Injectable()
export class ProfileGenerator {
  private readonly logger = new Logger(ProfileGenerator.name);
  private readonly client = env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : null;

  get enabled(): boolean {
    return this.client !== null;
  }

  async generate(input: GeneratorInput): Promise<SpeciesProfile> {
    if (!this.client) throw new Error('Falta ANTHROPIC_API_KEY');
    const started = Date.now();

    const plant = [
      `Especie: ${input.scientificName}`,
      input.family ? `Familia: ${input.family}` : null,
      input.knownCommonNames.length ? `Nombres comunes conocidos: ${input.knownCommonNames.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const { lang } = input;
    const names =
      lang === 'en'
        ? 'Rellena los datos rápidos de su ficha: nombres (commonNames: sus nombres comunes en INGLÉS), categoría, dificultad y quickFacts.'
        : 'Rellena los datos rápidos de su ficha: nombres, categoría, dificultad y quickFacts.';
    const [facts, toxicity, care, a, b] = await Promise.all([
      this.ask(factsPart, `${plant}\n\n${names}`, 4000, lang),
      this.ask(toxicityPart, `${plant}\n\nIndica su toxicidad para personas y para animales domésticos.`, 2000, lang),
      this.ask(carePart, `${plant}\n\nRellena los parámetros numéricos de cuidado ("care") y las indicaciones de herborismo ("herbalism").`, 3000, lang),
      this.ask(sectionsA, `${plant}\n\nEscribe estas secciones de su guía de cultivo.`, 8000, lang),
      this.ask(sectionsB, `${plant}\n\nEscribe estas secciones de su guía de cultivo.`, 8000, lang),
    ]);

    const sections = Object.fromEntries(
      Object.entries({ ...a, ...b }).map(([key, body]) => [key, { body }]),
    ) as SpeciesProfile['sections'];

    const profile = speciesProfileSchema.parse({
      ...facts,
      quickFacts: { ...facts.quickFacts, ...toxicity },
      ...care,
      sections,
    });
    this.logger.log(`Ficha de ${input.scientificName} generada en ${Math.round((Date.now() - started) / 1000)} s`);
    return profile;
  }

  /** Pide una parte con salida estructurada (con reintento en JSON normal si la API rechaza el esquema). */
  private ask<S extends z.ZodType>(schema: S, prompt: string, maxTokens: number, lang: 'es' | 'en'): Promise<z.infer<S>> {
    return askStructured(this.client!, this.logger, {
      schema,
      system: SYSTEM_PROMPT + languageRule(lang),
      content: prompt,
      maxTokens,
      model: env.ANTHROPIC_MODEL_CONTENT,
    });
  }
}
