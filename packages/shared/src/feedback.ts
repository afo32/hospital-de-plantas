import { z } from 'zod';
import { m, tr } from './i18n.js';

/* =====================================================================
 * Sugerencias de la gente: ideas nuevas, cambios, fallos…
 * Se guardan en la base de datos (tabla Feedback) y las personas
 * administradoras (ADMIN_EMAILS) las leen en Perfil → Sugerencias recibidas.
 * ===================================================================== */

export const FEEDBACK_TYPES = [
  {
    value: 'idea',
    label: '💡 Una idea nueva',
    en: '💡 A new idea',
    hint: 'Algo que te gustaría que la app hiciera',
    hintEn: 'Something you would like the app to do',
  },
  {
    value: 'change',
    label: '✏️ Cambiar algo',
    en: '✏️ Change something',
    hint: 'Algo que ya existe pero mejorarías',
    hintEn: 'Something that exists but you would improve',
  },
  {
    value: 'bug',
    label: '🐛 Algo falla',
    en: '🐛 Something is broken',
    hint: 'Un error, algo que se cierra o no carga',
    hintEn: 'An error, something that closes or does not load',
  },
  {
    value: 'other',
    label: '🌿 Otra cosa',
    en: '🌿 Something else',
    hint: 'Una opinión, una duda, un saludo…',
    hintEn: 'An opinion, a question, a hello…',
  },
] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number]['value'];
export const FEEDBACK_TYPE_VALUES = ['idea', 'change', 'bug', 'other'] as const;
export const FEEDBACK_STATUSES = ['new', 'read', 'done'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  get new() {
    return tr('Nueva', 'New');
  },
  get read() {
    return tr('Leída', 'Read');
  },
  get done() {
    return tr('Hecha', 'Done');
  },
};

export const FEEDBACK_MIN = 10;
export const FEEDBACK_MAX = 2000;

export const createFeedbackSchema = z.object({
  type: z.enum(FEEDBACK_TYPE_VALUES, m('Elige de qué se trata', 'Choose what it is about')),
  message: z
    .string()
    .trim()
    .min(FEEDBACK_MIN, m(`Cuéntanos un poco más (mínimo ${FEEDBACK_MIN} letras)`, `Tell us a bit more (at least ${FEEDBACK_MIN} characters)`))
    .max(FEEDBACK_MAX, m(`Máximo ${FEEDBACK_MAX} letras`, `${FEEDBACK_MAX} characters at most`)),
  /** ¿Se le puede escribir al email de su cuenta para preguntarle o avisarle? */
  contactOk: z.boolean().default(false),
  /** Versión de la app y sistema, para entender los fallos */
  appVersion: z.string().trim().max(30).optional(),
  platform: z.string().trim().max(30).optional(),
});
export type CreateFeedbackInput = z.input<typeof createFeedbackSchema>;

export const feedbackItemSchema = z.object({
  id: z.string(),
  type: z.enum(FEEDBACK_TYPE_VALUES),
  message: z.string(),
  status: z.enum(FEEDBACK_STATUSES),
  /** Nombre de quien la envió (null si borró su cuenta) */
  userName: z.string().nullable(),
  /** Solo si dio permiso para escribirle */
  email: z.string().nullable(),
  lang: z.string(),
  appVersion: z.string().nullable(),
  platform: z.string().nullable(),
  createdAt: z.string(),
});
export type FeedbackItem = z.infer<typeof feedbackItemSchema>;

export const feedbackListSchema = z.object({
  items: z.array(feedbackItemSchema),
  newCount: z.number().int(),
});
export type FeedbackList = z.infer<typeof feedbackListSchema>;

export const updateFeedbackSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES),
});
export type UpdateFeedbackInput = z.infer<typeof updateFeedbackSchema>;
