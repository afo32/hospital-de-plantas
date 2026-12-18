import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { type PropagationGuide, PROPAGATION_METHODS, type PropagationMethod, type StageDetection, stageDetectionSchema } from '@hdp/shared';
import { askStructured, imageBlock, languageRule } from '../ai/ask.js';
import { env } from '../config/env.js';

const SYSTEM_PROMPT = `Eres un viverista con mucha experiencia multiplicando plantas. Una persona ya empezó a criar una planta (semillas, esquejes, división o acodo) por su cuenta y ahora quiere seguir con la app. Tienes su guía paso a paso, con etapas numeradas desde 0.

Tu trabajo: mirar las fotos y decir en qué etapa de ESA guía está AHORA, para que siga desde ahí y no repita lo que ya hizo.

Reglas:
- Usa la señal "Pasa a la siguiente cuando" de cada etapa: si ya se cumple la de una etapa, está como mínimo en la siguiente.
- Si dudas entre dos etapas, elige la ANTERIOR (es mejor repetir un cuidado que saltarse uno) y baja la confianza.
- Fíjate en raíces (si se ven, cuántos cm), callo, brotes, hojas verdaderas frente a cotiledones, tamaño del recipiente, si ya está en tierra o en agua, ahilamiento, hongos y podredumbre.
- Si en las fotos no se ve ninguna planta, semilla, esqueje ni acodo, pon visible = false, stageIndex 0 y confianza low.
- Ten en cuenta lo que cuente la persona, pero da más peso a lo que se ve.
- "nextSteps": lo concreto que toca hacer ya en esa etapa, con cifras.
- Sé breve.`;

export type DetectInput = {
  scientificName: string;
  commonName: string | null;
  method: PropagationMethod;
  guide: PropagationGuide;
  photos: string[];
  notes?: string;
  lang: 'es' | 'en';
};

/** Mira las fotos de una crianza ya empezada y dice en qué etapa de la guía está. */
@Injectable()
export class StageDetector {
  private readonly logger = new Logger(StageDetector.name);
  private readonly client = env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : null;

  get enabled(): boolean {
    return !!this.client;
  }

  async detect(input: DetectInput): Promise<StageDetection> {
    if (!this.client) throw new Error('Falta ANTHROPIC_API_KEY');
    const method = PROPAGATION_METHODS.find((m) => m.value === input.method)!.label.toLowerCase();
    const stages = input.guide.stages
      .map(
        (s, i) =>
          `Etapa ${i}: ${s.title} (${s.minDays}-${s.maxDays} días)\n  Qué pasa: ${s.summary}\n  Pasa a la siguiente cuando: ${s.doneWhen}`,
      )
      .join('\n');
    const text = `Planta: ${input.commonName ? `${input.commonName} (${input.scientificName})` : input.scientificName}
Método: ${method}

Etapas de su guía:
${stages}

${input.notes ? `Lo que cuenta la persona: "${input.notes}"` : 'La persona no ha añadido comentarios.'}

Fotos de cómo está ahora: ${input.photos.length}. ¿En qué etapa (0-${input.guide.stages.length - 1}) está?`;

    const result = await askStructured(this.client, this.logger, {
      schema: stageDetectionSchema,
      system: SYSTEM_PROMPT + languageRule(input.lang),
      content: [...input.photos.map((p) => imageBlock(p)), { type: 'text', text }],
      maxTokens: 1200,
      timeoutMs: 90_000,
    });
    const last = input.guide.stages.length - 1;
    return {
      ...result,
      stageIndex: Math.min(Math.max(0, Math.round(result.stageIndex)), last),
      daysInStage: result.daysInStage == null ? null : Math.max(0, Math.min(365, Math.round(result.daysInStage))),
      aliveCount: result.aliveCount == null ? null : Math.max(0, Math.min(1000, Math.round(result.aliveCount))),
      nextSteps: result.nextSteps.slice(0, 3),
    };
  }
}
