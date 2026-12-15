import { z } from 'zod';
import { tr } from './i18n.js';

/**
 * Plan "Recién llegada": qué hacer las primeras semanas después de comprar una planta.
 * Son reglas fijas (sin IA) ajustadas al tipo de planta, su sitio y su ficha.
 */

/** Días que dura el plan. */
export const ARRIVAL_DAYS = 30;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const arrivalTaskSchema = z.object({
  id: z.string(),
  /** Día del plan (0 = el día que llegó) */
  offset: z.number().int(),
  dueDay: day,
  title: z.string(),
  detail: z.string(),
  done: z.boolean(),
});
export type ArrivalTask = z.infer<typeof arrivalTaskSchema>;

export const arrivalPlanSchema = z.object({
  startDay: day,
  endDay: day,
  /** Día del plan en el que estamos (0 = el día que llegó) */
  dayNumber: z.number().int(),
  tasks: z.array(arrivalTaskSchema),
  /** Frase de ánimo/explicación para la cabecera */
  intro: z.string(),
});
export type ArrivalPlan = z.infer<typeof arrivalPlanSchema>;

export const arrivalTaskInputSchema = z.object({
  taskId: z.string().min(1).max(40),
  done: z.boolean(),
});
export type ArrivalTaskInput = z.infer<typeof arrivalTaskInputSchema>;

export type ArrivalFacts = {
  category: string;
  location: string; // indoor | outdoor | indoor_night_outdoor_day
  lightLevel: string; // full_sun | partial_sun | bright_indirect | low
  hasDrainage: boolean;
  waterStyle: string; // keep_moist | dry_top_2cm | dry_top_half | dry_fully
  humidityMinPct: number;
  luxMin: number;
  frostTolerant: boolean;
  tempMinC: number;
  /** Animales para los que es tóxica (perros, gatos…) */
  toxicFor: string[];
  /** Cuántas plantas más hay en el jardín */
  otherPlants: number;
  /** Mes (1–12) en que llegó */
  month: number;
  southern: boolean;
};

type Draft = { id: string; offset: number; title: string; detail: string };

const DRY_CHECK: Record<string, () => string> = {
  keep_moist: () =>
    tr(
      'Mete el dedo 1 cm en la tierra: riega solo si esa capa está seca.',
      'Push a finger 1 cm into the soil: water only if that layer is dry.',
    ),
  dry_top_2cm: () =>
    tr(
      'Mete el dedo 2–3 cm en la tierra: riega solo si a esa profundidad está seca.',
      'Push a finger 2–3 cm into the soil: water only if it is dry at that depth.',
    ),
  dry_top_half: () =>
    tr(
      'Clava un palillo de madera hasta la mitad de la maceta: si sale limpio y seco, riega; si sale con tierra pegada, espera.',
      'Push a wooden skewer halfway down the pot: if it comes out clean and dry, water; if soil sticks to it, wait.',
    ),
  dry_fully: () =>
    tr(
      'No la riegues la primera semana aunque la tierra parezca seca. Después, riega solo cuando la maceta pese poco y la tierra esté seca del todo.',
      'Do not water it in the first week even if the soil looks dry. After that, water only when the pot feels light and the soil is completely dry.',
    ),
};

/** ["gatos", "perros", "aves"] → "gatos, perros y aves" (o "cats, dogs and birds"). */
function listOf(items: string[]) {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${tr('y', 'and')} ${items[items.length - 1]}`;
}

function isWinter(month: number, southern: boolean) {
  return southern ? [6, 7, 8].includes(month) : [12, 1, 2].includes(month);
}

/** Tareas del plan "Recién llegada" (sin fechas ni estado), en el idioma actual. */
export function arrivalDrafts(f: ArrivalFacts): Draft[] {
  const out: Draft[] = [];
  const add = (id: string, offset: number, title: string, detail: string) => out.push({ id, offset, title, detail });
  const c = f.category;
  const succulent = c === 'cacti' || c === 'succulents';
  const outside = f.location !== 'indoor';
  const winter = isWinter(f.month, f.southern);

  /* ---------- Día 0: al llegar a casa ---------- */
  add(
    'unwrap',
    0,
    tr('Quítale el envoltorio', 'Take off the wrapping'),
    tr(
      'Retira el plástico o papel de la tienda: no deja que le dé el aire ni la luz. Si tiene una etiqueta pegada a una hoja o un palito con cartel clavado en la tierra, quítalos también.',
      'Remove the shop plastic or paper: it blocks air and light. If there is a label stuck to a leaf or a tag pushed into the soil, take those off too.',
    ),
  );
  add(
    'inspect',
    0,
    tr('Revísala por si trae bichos', 'Check it for pests'),
    tr(
      'Mira con calma el envés de las hojas, las axilas (donde la hoja se une al tallo) y la superficie de la tierra. Busca puntitos que se mueven, telarañas finas, bolitas blancas como algodón, escamas marrones pegadas o mosquitas al mover la maceta. Si ves algo, haz una revisión en la pestaña Salud.',
      'Take your time checking the undersides of the leaves, the leaf joints and the soil surface. Look for tiny moving dots, fine webbing, white cottony blobs, brown scales stuck to the stems or small flies when you move the pot. If you see anything, run a check in the Health tab.',
    ),
  );
  if (f.otherPlants > 0) {
    add(
      'quarantine',
      0,
      tr('Tenla aparte dos semanas', 'Keep it apart for two weeks'),
      tr(
        'Aunque parezca sana, ponla a 1–2 metros de tus otras plantas (o en otra habitación) durante 14 días. Muchas plagas tardan en verse y así no se contagian.',
        'Even if it looks healthy, keep it 1–2 metres from your other plants (or in another room) for 14 days. Many pests take a while to show, and this stops them spreading.',
      ),
    );
  }
  add(
    'pot_check',
    0,
    f.hasDrainage
      ? tr('Mira la maceta por dentro', 'Look inside the pot')
      : tr('Ojo: su maceta no tiene agujeros', 'Careful: its pot has no holes'),
    f.hasDrainage
      ? tr(
          'Muchas plantas vienen en una maceta de plástico de vivero metida dentro de otra decorativa. Si es así, déjala en la de vivero de momento y vacía el agua que se quede en el fondo de la de fuera cada vez que riegues.',
          'Many plants come in a plastic nursery pot inside a decorative one. If so, leave it in the nursery pot for now and empty any water left in the outer pot every time you water.',
        )
      : tr(
          'Si vino en una maceta sin agujeros, casi seguro que dentro hay otra de plástico de vivero: sácala y déjala en esa. Si no la hay, no la cambies todavía, pero riega muy poco y vacía cualquier agua que se acumule.',
          'If it came in a pot without holes, there is almost always a plastic nursery pot inside: lift it out and keep the plant in that. If there isn’t one, don’t repot yet, but water very sparingly and pour off any water that collects.',
        ),
  );
  add(
    'water_first',
    0,
    tr('No la riegues por costumbre', 'Don’t water out of habit'),
    `${tr('En la tienda la riegan mucho y la tierra suele venir húmeda.', 'Shops water a lot, so the soil usually arrives damp.')} ${(DRY_CHECK[f.waterStyle] ?? DRY_CHECK.dry_top_2cm)()}`,
  );

  if (succulent) {
    add(
      'glued_stones',
      0,
      tr('Quita las piedras pegadas, si las tiene', 'Remove glued-on stones, if any'),
      tr(
        'Algunos cactus y suculentas se venden con piedrecitas o arena de colores pegadas con cola encima de la tierra. Esa costra no deja pasar el agua ni el aire: rómpela con cuidado y retírala.',
        'Some cacti and succulents are sold with pebbles or coloured sand glued on top of the soil. That crust stops water and air getting through: break it carefully and remove it.',
      ),
    );
  }
  if (c === 'herbs') {
    add(
      'herbs_split',
      3,
      tr('Sepárala en varias macetas', 'Split it into several pots'),
      tr(
        'Las aromáticas del súper o del vivero suelen ser muchas plantitas apretadas en una sola maceta y se ahogan unas a otras. Sácalas con el cepellón, divídelo con los dedos en 2 o 3 trozos y planta cada uno en su maceta con tierra nueva.',
        'Supermarket and nursery herbs are usually lots of seedlings crammed into one pot, choking each other. Ease out the root ball, split it with your fingers into 2 or 3 clumps and plant each in its own pot with fresh soil.',
      ),
    );
  }
  if (c === 'carnivorous') {
    add(
      'carnivorous_water',
      0,
      tr('Solo agua de lluvia o destilada', 'Only rainwater or distilled water'),
      tr(
        'El agua del grifo tiene sales que la matan poco a poco. Riégala por debajo con un plato siempre con 1–2 cm de agua de lluvia o destilada. No la abones y no toques las trampas: cada vez que se cierran sin presa gastan energía.',
        'Tap water has salts that slowly kill it. Water from below with a saucer always holding 1–2 cm of rainwater or distilled water. Do not fertilize it and do not touch the traps: every time they close on nothing they waste energy.',
      ),
    );
  }
  if (c === 'orchids') {
    add(
      'orchid_roots',
      0,
      tr('Mira sus raíces y no la cambies de maceta', 'Watch its roots and don’t repot it'),
      tr(
        'Por la maceta transparente se ven las raíces: verdes = acaba de beber; plateadas = ya toca regar (en remojo 10 minutos y escurrir bien). No la trasplantes mientras tenga flor. Es normal que pierda algún capullo con el cambio de sitio.',
        'You can see the roots through the clear pot: green = just watered; silvery = time to water (soak for 10 minutes and drain well). Do not repot while it is in flower. It is normal for it to drop a bud or two after the move.',
      ),
    );
  }
  if (c === 'seasonal_flowers' || c === 'bulbs') {
    add(
      'deadhead',
      3,
      tr('Quita las flores que se marchiten', 'Remove flowers as they fade'),
      tr(
        'Corta las flores secas por la base de su tallito: así gasta la energía en sacar flores nuevas y no en hacer semillas.',
        'Snip faded flowers off at the base of their stalk: that way it spends its energy on new blooms instead of seeds.',
      ),
    );
  }

  /* ---------- El sitio ---------- */
  add(
    'place',
    0,
    tr('Elige su sitio y no la muevas', 'Pick its spot and leave it there'),
    outside
      ? tr(
          'Ponla donde vaya a vivir, protegida del viento fuerte. Cada cambio de sitio le cuesta adaptarse, así que intenta no moverla durante un mes.',
          'Put it where it will live, sheltered from strong wind. Every move takes effort to adjust to, so try not to move it for a month.',
        )
      : tr(
          'Ponla donde vaya a vivir, lejos de radiadores, aire acondicionado y corrientes de puertas. Cada cambio de sitio le cuesta adaptarse, así que intenta no moverla durante un mes.',
          'Put it where it will live, away from radiators, air conditioning and draughty doors. Every move takes effort to adjust to, so try not to move it for a month.',
        ),
  );
  const strongSun = f.lightLevel === 'full_sun' || (outside && f.lightLevel === 'partial_sun');
  if (strongSun) {
    add(
      'sun_1',
      0,
      tr('Acostúmbrala al sol poco a poco', 'Get it used to the sun gradually'),
      tr(
        'En el vivero vivía con luz filtrada y el sol directo de golpe le quema las hojas (manchas blancas o marrones). Esta primera semana, que le dé solo 1–2 horas de sol de la mañana y el resto en semisombra.',
        'At the nursery it lived in filtered light, and sudden direct sun scorches the leaves (white or brown patches). This first week, give it only 1–2 hours of morning sun and partial shade the rest of the day.',
      ),
    );
    add(
      'sun_2',
      7,
      tr('Dale media jornada de sol', 'Give it half a day of sun'),
      tr(
        'Si no ves manchas claras ni hojas quemadas, sube a 3–4 horas de sol, mejor por la mañana o por la tarde.',
        'If you see no pale patches or scorched leaves, go up to 3–4 hours of sun, ideally morning or late afternoon.',
      ),
    );
    add(
      'sun_3',
      14,
      tr('Ya puede estar en su sitio al sol', 'It can now go in its sunny spot'),
      tr(
        'Ya debería aguantar el sol que le corresponde. Si aun así se marca alguna hoja, vuelve un paso atrás unos días.',
        'It should now cope with its full sun. If a leaf still gets marked, go back a step for a few days.',
      ),
    );
  } else if (f.luxMin >= 10_000 && f.lightLevel === 'low') {
    add(
      'more_light',
      0,
      tr('Necesita más luz de la que tendrá ahí', 'It needs more light than it will get there'),
      tr(
        'Su ficha pide mucha luz y el sitio que has elegido es oscuro. Acércala a una ventana luminosa o usa el medidor de luz para encontrar un sitio mejor.',
        'Its profile calls for lots of light and the spot you chose is dark. Move it near a bright window or use the light meter to find a better place.',
      ),
    );
  }
  if (outside && winter && (!f.frostTolerant || f.tempMinC > 0)) {
    const min = f.tempMinC;
    const warn = Math.max(f.tempMinC + 3, 5);
    add(
      'winter_out',
      0,
      tr('Cuidado con las noches frías', 'Watch out for cold nights'),
      tr(
        `La compraste en invierno y viene de un invernadero. Aguanta hasta ${min} °C: las primeras semanas, si la noche va a bajar de ${warn} °C, métela dentro o tápala con tela térmica. Te avisaremos de las noches frías.`,
        `You bought it in winter and it comes from a greenhouse. It copes down to ${min} °C: for the first few weeks, if the night will drop below ${warn} °C, bring it inside or cover it with frost cloth. We will warn you about cold nights.`,
      ),
    );
  }
  if (f.humidityMinPct >= 60 && !outside) {
    add(
      'humidity',
      0,
      tr('Súbele la humedad', 'Raise the humidity'),
      tr(
        'Viene de un invernadero muy húmedo y en casa el aire es seco, sobre todo con calefacción. Pon la maceta sobre un plato con piedras y agua (sin que el fondo toque el agua) o agrúpala con otras plantas cuando acabe la cuarentena.',
        'It comes from a very humid greenhouse, and indoor air is dry, especially with the heating on. Stand the pot on a tray of pebbles and water (without the base touching the water) or group it with other plants once quarantine is over.',
      ),
    );
  }
  if (f.toxicFor.length) {
    add(
      'pets',
      0,
      tr(
        `Ponla fuera del alcance de ${listOf(f.toxicFor.map((x) => x.toLowerCase()))}`,
        `Keep it out of reach of ${listOf(f.toxicFor.map((x) => x.toLowerCase()))}`,
      ),
      tr(
        'Es tóxica para ellos si la muerden. Súbela a una balda alta o a una habitación donde no entren, y recoge las hojas que se le caigan.',
        'It is toxic to them if they chew it. Put it on a high shelf or in a room they can’t get into, and pick up any leaves that drop.',
      ),
    );
  }

  /* ---------- Seguimiento ---------- */
  add(
    'react',
    3,
    tr('Mira cómo se está adaptando', 'See how it is settling in'),
    tr(
      'Es normal que amarillee o se le caiga alguna hoja de abajo, o que pierda algún capullo: es el estrés del cambio. Si se le caen muchas hojas, se arrugan o se ponen blandas, revisa la luz y el riego, o haz una revisión en Salud.',
      'It is normal for a lower leaf to yellow or drop, or for a bud to fall: that is the stress of the move. If many leaves drop, wrinkle or go soft, check the light and watering, or run a Health check.',
    ),
  );
  add(
    'inspect_2',
    7,
    tr('Segunda revisión de bichos', 'Second pest check'),
    tr(
      'Vuelve a mirar el envés de las hojas y la tierra. Los huevos que no se veían el primer día ya han podido abrirse. Si ves mosquitas, deja secar más la capa de arriba de la tierra.',
      'Check the undersides of the leaves and the soil again. Eggs you could not see on day one may have hatched by now. If you see little flies, let the top layer of soil dry out more.',
    ),
  );
  add(
    'inspect_3',
    14,
    f.otherPlants > 0
      ? tr('Última revisión y fin de la cuarentena', 'Last check and end of quarantine')
      : tr('Última revisión de bichos', 'Last pest check'),
    f.otherPlants > 0
      ? tr(
          'Revísala una última vez. Si no has visto nada raro, ya puede ir con tus otras plantas.',
          'Check it one last time. If you have seen nothing odd, it can join your other plants.',
        )
      : tr(
          'Revísala una última vez. Si no has visto nada raro, la planta está limpia.',
          'Check it one last time. If you have seen nothing odd, the plant is clean.',
        ),
  );
  add(
    'repot_check',
    21,
    tr('¿Necesita otra maceta?', 'Does it need a new pot?'),
    winter
      ? tr(
          'Ya se ha adaptado. Comprueba las señales de trasplante en la pestaña Cuidado; si hace falta, mejor espera a principios de primavera, salvo que la maceta esté reventando de raíces.',
          'It has settled in. Check the repotting signs in the Care tab; if it needs it, better wait until early spring, unless the pot is bursting with roots.',
        )
      : tr(
          'Ya se ha adaptado y puedes cambiarla de maceta si lo necesita. Comprueba las señales de trasplante en la pestaña Cuidado: no la trasplantes solo porque sí.',
          'It has settled in and you can repot it if it needs it. Check the repotting signs in the Care tab: don’t repot just for the sake of it.',
        ),
  );
  if (c !== 'carnivorous') {
    add(
      'fertilize_start',
      30,
      tr('Ya puedes empezar a abonar', 'You can start fertilizing now'),
      tr(
        'En el vivero la abonan mucho, por eso hemos esperado un mes. A partir de hoy sigue el calendario de abono de la pestaña Cuidado (si está en reposo por la época, se retomará solo).',
        'Nurseries fertilize heavily, which is why we waited a month. From today, follow the feeding schedule in the Care tab (if it is resting for the season, it will resume on its own).',
      ),
    );
  }
  return out.sort((a, b) => a.offset - b.offset);
}

export function arrivalIntro(category: string): string {
  if (category === 'cacti' || category === 'succulents') {
    return tr(
      'El primer mes es de adaptación: poca agua, sol poco a poco y paciencia.',
      'The first month is about settling in: little water, sun bit by bit, and patience.',
    );
  }
  return tr(
    'El primer mes es de adaptación: pocos cambios, mucha observación y nada de abono.',
    'The first month is about settling in: few changes, lots of watching and no fertilizer.',
  );
}
