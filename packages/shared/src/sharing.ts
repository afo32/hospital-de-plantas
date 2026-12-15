import { z } from 'zod';
import { m, tr } from './i18n.js';

/* =====================================================================
 * Jardines compartidos: miembros, roles, invitaciones y actividad
 * ===================================================================== */

export const ROLE_LABELS = {
  get owner() {
    return tr('Dueño', 'Owner');
  },
  get editor() {
    return tr('Cuida', 'Caretaker');
  },
  get viewer() {
    return tr('Solo mira', 'Viewer');
  },
} as const;

export const ROLE_HINTS = {
  get owner() {
    return tr('Puede hacerlo todo: invitar, cambiar permisos y borrar el jardín.', 'Can do everything: invite people, change permissions and delete the garden.');
  },
  get editor() {
    return tr('Puede regar, añadir plantas, escribir notas y hacer revisiones de salud.', 'Can water, add plants, write notes and run health checks.');
  },
  get viewer() {
    return tr('Ve las plantas y sus cuidados, pero no puede cambiar nada.', 'Can see the plants and their care, but cannot change anything.');
  },
} as const;

export const gardenRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type GardenRoleValue = z.infer<typeof gardenRoleSchema>;
export const inviteRoleSchema = z.enum(['editor', 'viewer']);

/** Máximo de personas por jardín. */
export const MAX_GARDEN_MEMBERS = 10;

export const gardenNameSchema = z.string().trim().min(1, m('Ponle un nombre', 'Give it a name')).max(40, m('Máximo 40 caracteres', '40 characters maximum'));

export const createGardenSchema = z.object({ name: gardenNameSchema });
export type CreateGardenInput = z.infer<typeof createGardenSchema>;

export const gardenSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  role: gardenRoleSchema,
  memberCount: z.number().int(),
  plantCount: z.number().int(),
  ownerName: z.string().nullable().default(null),
});
export type GardenSummary = z.infer<typeof gardenSummarySchema>;

/**
 * Nombre para mostrar: los jardines compartidos contigo que se llaman "Mi jardín" pasan a
 * "Jardín de Juan", para no confundirlos con el tuyo.
 */
export function gardenLabel(g: { name: string; role: string; ownerName?: string | null }): string {
  const generic = ['mi jardín', 'my garden'].includes(g.name.trim().toLowerCase());
  if (g.role !== 'owner' && g.ownerName && generic) {
    const first = g.ownerName.split(' ')[0];
    return tr(`Jardín de ${first}`, `${first}'s garden`);
  }
  // El jardín por defecto se llama "Mi jardín": se muestra en el idioma de la app.
  if (generic) return tr('Mi jardín', 'My garden');
  return g.name;
}

export const gardenListSchema = z.object({ gardens: z.array(gardenSummarySchema) });

export const memberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  role: gardenRoleSchema,
  joinedAt: z.string(),
  isMe: z.boolean(),
});
export type Member = z.infer<typeof memberSchema>;

export const inviteSchema = z.object({
  id: z.uuid(),
  /** Código para escribir a mano, p. ej. "HOJA-7K3Q" */
  code: z.string(),
  role: inviteRoleSchema,
  expiresAt: z.string(),
  /** Enlace que abre la app directamente */
  link: z.string(),
});
export type Invite = z.infer<typeof inviteSchema>;

export const gardenDetailSchema = z.object({
  garden: gardenSummarySchema,
  members: z.array(memberSchema),
  /** Invitaciones pendientes (solo las ve el dueño) */
  invites: z.array(inviteSchema),
});
export type GardenDetail = z.infer<typeof gardenDetailSchema>;

export const createInviteSchema = z.object({ role: inviteRoleSchema.default('editor') });
export type CreateInviteInput = z.input<typeof createInviteSchema>;

export const updateMemberSchema = z.object({ role: inviteRoleSchema });

/** Lo que ves antes de aceptar una invitación. */
export const invitePreviewSchema = z.object({
  code: z.string(),
  gardenId: z.uuid(),
  gardenName: z.string(),
  invitedBy: z.string().nullable(),
  role: inviteRoleSchema,
  plantCount: z.number().int(),
  memberCount: z.number().int(),
  alreadyMember: z.boolean(),
});
export type InvitePreview = z.infer<typeof invitePreviewSchema>;

/** "hoja7k3q", "HOJA 7K3Q" o "hoja-7k3q" → "HOJA-7K3Q". */
export function normalizeInviteCode(input: string): string {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

export const ACTIVITY_KINDS = ['water', 'fertilize', 'repot', 'snooze', 'plant_added', 'note', 'diagnosis', 'joined'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const activityItemSchema = z.object({
  id: z.string(),
  kind: z.enum(ACTIVITY_KINDS),
  actorName: z.string(),
  isMe: z.boolean(),
  plantId: z.uuid().nullable(),
  plantName: z.string().nullable(),
  /** Frase lista para mostrar: "regó Monstera" */
  text: z.string(),
  at: z.string(),
});
export type ActivityItem = z.infer<typeof activityItemSchema>;

export const activityListSchema = z.object({ items: z.array(activityItemSchema) });

/* ---------- Notificaciones push ---------- */

export const pushTokenSchema = z.object({
  /** Token de Expo: "ExponentPushToken[…]" */
  token: z.string().min(10).max(200),
  platform: z.enum(['android', 'ios']),
});
export type PushTokenInput = z.infer<typeof pushTokenSchema>;

export const removePushTokenSchema = z.object({ token: z.string().min(10).max(200) });
