import { type ActivityKind, tr } from '@hdp/shared';

/** Acciones que se avisan a las demás personas del jardín. */
export type PushKind = Exclude<ActivityKind, 'snooze'>;

export type PendingBatch = {
  gardenId: string;
  gardenName: string;
  actorId: string;
  actorName: string;
  /** Plantas por tipo de acción, en orden */
  items: { kind: PushKind; plantId: string | null; plantName: string | null; extra?: string }[];
};

const VERBS = (): Record<Exclude<PushKind, 'joined'>, string> => ({
  water: tr('Regó', 'Watered'),
  fertilize: tr('Abonó', 'Fertilized'),
  repot: tr('Trasplantó', 'Repotted'),
  plant_added: tr('Añadió', 'Added'),
  note: tr('Escribió una nota sobre', 'Wrote a note about'),
  diagnosis: tr('Revisó la salud de', 'Checked the health of'),
});

/** "Monstera", "Monstera y Pothos", "Monstera, Pothos y 2 más" */
export function listNames(names: string[]): string {
  const unique = [...new Set(names)];
  if (unique.length <= 1) return unique[0] ?? '';
  const and = tr('y', 'and');
  if (unique.length === 2) return `${unique[0]} ${and} ${unique[1]}`;
  if (unique.length === 3) return `${unique[0]}, ${unique[1]} ${and} ${unique[2]}`;
  return `${unique[0]}, ${unique[1]} ${and} ${unique.length - 2} ${tr('más', 'more')}`;
}

/** Junta varias acciones de una persona en un solo aviso. */
export function buildGardenMessage(batch: PendingBatch): { title: string; body: string; plantId: string | null } {
  const lines: string[] = [];
  const order: PushKind[] = ['joined', 'water', 'fertilize', 'repot', 'plant_added', 'diagnosis', 'note'];
  for (const kind of order) {
    const items = batch.items.filter((i) => i.kind === kind);
    if (!items.length) continue;
    if (kind === 'joined') {
      lines.push(tr('Se ha unido al jardín 🌱', 'Joined the garden 🌱'));
      continue;
    }
    if (kind === 'diagnosis') {
      for (const i of items) lines.push(`${VERBS().diagnosis} ${i.plantName}${i.extra ? `: ${i.extra}` : ''}`);
      continue;
    }
    lines.push(`${VERBS()[kind]} ${listNames(items.map((i) => i.plantName ?? tr('una planta', 'a plant')))}`);
  }
  const plants = new Set(batch.items.map((i) => i.plantId).filter(Boolean));
  return {
    title: `${batch.actorName} · ${['mi jardín', 'my garden'].includes(batch.gardenName.trim().toLowerCase()) ? tr('Mi jardín', 'My garden') : batch.gardenName}`,
    body: lines.join('\n'),
    plantId: plants.size === 1 ? [...plants][0]! : null,
  };
}
