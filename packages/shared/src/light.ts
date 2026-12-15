/**
 * Recomendaciones de luz SIN IA: a partir de lo que mide el móvil (o de lo que cuenta la persona)
 * y de lo que necesita la especie. Mismo resultado en la app y en el servidor.
 */

import { currentLang, tr } from './i18n.js';

export const LIGHT_WINDOWS = [
  { value: 'south', label: 'Sur', en: 'South' },
  { value: 'west', label: 'Oeste', en: 'West' },
  { value: 'east', label: 'Este', en: 'East' },
  { value: 'north', label: 'Norte', en: 'North' },
  { value: 'none', label: 'No hay ventana', en: 'No window' },
  { value: 'unknown', label: 'No lo sé', en: 'I don\'t know' },
] as const;

export const LIGHT_DISTANCES = [
  { value: 'touching', label: 'Pegada (< 50 cm)', en: 'Right next to it (< 50 cm)' },
  { value: 'near', label: '50 cm – 1 m', en: '50 cm – 1 m' },
  { value: 'mid', label: '1 – 2 m', en: '1 – 2 m' },
  { value: 'far', label: 'Más de 2 m', en: 'More than 2 m' },
] as const;

export const LIGHT_FILTERS = [
  { value: 'sheer_curtain', label: 'Visillo o cortina fina', en: 'Sheer curtain' },
  { value: 'blinds', label: 'Persiana medio bajada', en: 'Blinds half down' },
  { value: 'obstacle', label: 'Árbol o edificio delante', en: 'Tree or building in front' },
  { value: 'frosted', label: 'Cristal opaco o tintado', en: 'Frosted or tinted glass' },
] as const;

export const LIGHT_ARTIFICIAL = [
  { value: 'none', label: 'Ninguna', en: 'None' },
  { value: 'regular', label: 'Lámpara normal de casa', en: 'Regular household lamp' },
  { value: 'grow', label: 'Lámpara de cultivo (LED)', en: 'Grow light (LED)' },
] as const;

export type LightWindow = (typeof LIGHT_WINDOWS)[number]['value'];
export type LightDistance = (typeof LIGHT_DISTANCES)[number]['value'];
export type LightFilter = (typeof LIGHT_FILTERS)[number]['value'];
export type LightArtificial = (typeof LIGHT_ARTIFICIAL)[number]['value'];

export type LightSetup = {
  window: LightWindow;
  distance: LightDistance;
  filters: LightFilter[];
  artificial: LightArtificial;
};

export type LightAdviceInput = {
  /** Lux medidos; null si el móvil no tiene sensor (se estima con las respuestas) */
  lux: number | null;
  range: { min: number; ideal: number; max: number };
  setup: LightSetup;
  outdoor: boolean;
  southern: boolean;
  /** 1–12 */
  month: number;
  plantName: string;
};

export type LightAdvice = {
  status: 'low' | 'high' | 'ok';
  /** Lux usados para decidir (medidos o estimados) */
  lux: number;
  estimated: boolean;
  summary: string;
  actions: { title: string; detail: string }[];
  idealPlace: string;
  signs: string;
};

/** Luz aproximada pegada a cada ventana a mediodía (hemisferio norte; en el sur se cambian norte y sur). */
const WINDOW_LUX: Record<LightWindow, number> = {
  south: 25_000,
  west: 12_000,
  east: 9_000,
  north: 2_500,
  none: 150,
  unknown: 6_000,
};
const DISTANCE_FACTOR: Record<LightDistance, number> = { touching: 1, near: 0.5, mid: 0.2, far: 0.08 };
const FILTER_FACTOR: Record<LightFilter, number> = { sheer_curtain: 0.5, blinds: 0.5, obstacle: 0.5, frosted: 0.6 };

const fmt = (n: number) => Math.round(n).toLocaleString(currentLang() === 'en' ? 'en-GB' : 'es-ES');

/** Lux aproximados según dónde está la planta. */
export function estimateLux(setup: LightSetup, southern = false): number {
  const win = southern && setup.window === 'south' ? 'north' : southern && setup.window === 'north' ? 'south' : setup.window;
  let lux = WINDOW_LUX[win] * (setup.window === 'none' ? 1 : DISTANCE_FACTOR[setup.distance]);
  for (const f of setup.filters) lux *= FILTER_FACTOR[f];
  if (setup.artificial === 'grow') lux += 8_000;
  else if (setup.artificial === 'regular') lux += 150;
  return Math.round(lux);
}

/** Dónde le iría bien según la luz ideal de la especie. */
export function idealPlaceFor(range: LightAdviceInput['range'], southern: boolean): string {
  const sunny = southern ? tr('norte', 'north') : tr('sur', 'south');
  const shady = southern ? tr('sur', 'south') : tr('norte', 'north');
  if (range.ideal >= 20_000) {
    return tr(
      `Sol directo: pegada a una ventana ${sunny} u oeste, o fuera en la época cálida.`,
      `Direct sun: right by a ${sunny}- or west-facing window, or outside in the warm season.`,
    );
  }
  if (range.ideal >= 10_000) {
    return tr(
      `Mucha luz con algo de sol: a menos de 1 m de una ventana este u oeste, o ${sunny} con visillo.`,
      `Plenty of light with some sun: less than 1 m from an east- or west-facing window, or a ${sunny}-facing one with a sheer curtain.`,
    );
  }
  if (range.ideal >= 2_500) {
    return tr(
      `Luz indirecta brillante: a 1–2 m de una ventana ${sunny} u oeste, o junto a una ventana este o ${shady}, sin sol directo en las horas centrales.`,
      `Bright indirect light: 1–2 m from a ${sunny}- or west-facing window, or next to an east- or ${shady}-facing one, with no direct midday sun.`,
    );
  }
  return tr(
    `Semisombra: a 2–3 m de la ventana, o junto a una ventana ${shady}.`,
    `Partial shade: 2–3 m from the window, or next to a ${shady}-facing window.`,
  );
}

export function lightAdvice(input: LightAdviceInput): LightAdvice {
  const { range, setup, outdoor, southern, plantName } = input;
  const estimated = input.lux == null;
  const lux = input.lux ?? estimateLux(setup, southern);
  const status: LightAdvice['status'] = lux < range.min ? 'low' : lux > range.max ? 'high' : 'ok';
  const winterMonths = southern ? [5, 6, 7, 8] : [11, 12, 1, 2];
  const winter = winterMonths.includes(input.month);
  const sunny = southern ? 'north' : 'south';
  const shady = southern ? 'south' : 'north';
  const dir = (d: 'north' | 'south') => (d === 'north' ? tr('norte', 'north') : tr('sur', 'south'));
  const actions: LightAdvice['actions'] = [];
  const add = (title: string, detail: string) => actions.push({ title, detail });

  if (status === 'low') {
    const missing = range.min / Math.max(lux, 1);
    if (setup.window === 'none') {
      add(
        tr('Sin ventana necesita luz artificial', 'Without a window it needs artificial light'),
        tr(
          'Pon una lámpara LED de cultivo de espectro completo (15–30 W) a 30–40 cm por encima, 12–14 horas al día con un temporizador.',
          'Use a full-spectrum LED grow light (15–30 W) 30–40 cm above it, 12–14 hours a day on a timer.',
        ),
      );
    } else {
      if (setup.distance === 'mid' || setup.distance === 'far') {
        const far = setup.distance === 'far';
        add(
          tr('Acércala a la ventana', 'Move it closer to the window'),
          tr(
            `La luz cae muy rápido con la distancia: de ${far ? 'más de 2 m' : '1–2 m'} a menos de 1 m recibe entre ${far ? '6 y 12' : '2 y 5'} veces más.`,
            `Light drops fast with distance: going from ${far ? 'more than 2 m' : '1–2 m'} to under 1 m gives it ${far ? '6 to 12' : '2 to 5'} times more.`,
          ),
        );
      } else if (setup.distance === 'near' && missing > 1.3) {
        add(
          tr('Pégala al cristal', 'Put it right by the glass'),
          tr(
            'Entre 50 cm y 1 m ya pierde la mitad de la luz que entra por la ventana.',
            'At 50 cm to 1 m it already loses half the light coming through the window.',
          ),
        );
      }
      if (setup.filters.includes('sheer_curtain')) {
        add(
          tr('Recoge el visillo durante el día', 'Open the sheer curtain during the day'),
          tr('Una cortina fina quita hasta la mitad de la luz.', 'A thin curtain blocks up to half the light.'),
        );
      }
      if (setup.filters.includes('blinds')) {
        add(
          tr('Sube la persiana del todo de día', 'Raise the blinds fully during the day'),
          tr('Media persiana es media luz.', 'Half-closed blinds mean half the light.'),
        );
      }
      if (setup.filters.includes('obstacle')) {
        add(
          tr('Prueba otra ventana', 'Try another window'),
          tr(
            'Un árbol o un edificio delante le quita mucha luz aunque la ventana sea buena.',
            'A tree or building in front takes a lot of light, even from a good window.',
          ),
        );
      }
      if (setup.filters.includes('frosted')) {
        add(
          tr('Busca una ventana de cristal transparente', 'Find a window with clear glass'),
          tr('El cristal opaco o tintado filtra buena parte de la luz.', 'Frosted or tinted glass filters out much of the light.'),
        );
      }
      if (setup.window === shady && range.ideal > 4_000) {
        const better = range.ideal >= 10_000 ? tr(` o ${dir(sunny)}`, ` or ${dir(sunny)}`) : '';
        add(
          tr('Cámbiala de ventana', 'Move it to another window'),
          tr(
            `Una ventana ${dir(shady)} nunca recibe sol: muévela a una este u oeste${better}.`,
            `A ${dir(shady)}-facing window never gets sun: move it to an east- or west-facing one${better}.`,
          ),
        );
      } else if (setup.window === 'east' && range.ideal >= 20_000) {
        add(
          tr('Necesita más horas de sol', 'It needs more hours of sun'),
          tr(
            `El este solo da sol por la mañana: le irá mejor una ventana ${dir(sunny)} u oeste.`,
            `An east-facing window only gets morning sun: a ${dir(sunny)}- or west-facing one will suit it better.`,
          ),
        );
      }
      if (missing >= 2.5 && setup.artificial !== 'grow') {
        add(
          tr('Si no puedes moverla, añade una lámpara de cultivo', "If you can't move it, add a grow light"),
          tr(
            'LED de espectro completo de 15–30 W a 30–40 cm, 12–14 horas al día con temporizador.',
            'A full-spectrum 15–30 W LED at 30–40 cm, 12–14 hours a day on a timer.',
          ),
        );
      }
    }
    if (setup.artificial === 'regular') {
      add(
        tr('Las lámparas de casa no cuentan', "Household lamps don't count"),
        tr(
          'Una bombilla normal apenas le da 100–300 lux: no sustituye a la ventana.',
          'A normal bulb only gives it 100–300 lux: it is no substitute for a window.',
        ),
      );
    }
    if (setup.artificial === 'grow') {
      add(
        tr('Acerca la lámpara de cultivo', 'Move the grow light closer'),
        tr(
          'A 20–30 cm de las hojas y 12–14 horas al día. Cada vez que la alejas al doble, recibe la cuarta parte.',
          'Keep it 20–30 cm from the leaves for 12–14 hours a day. Doubling the distance cuts the light to a quarter.',
        ),
      );
    }
    if (winter) {
      add(
        tr('Ten en cuenta el invierno', 'Bear winter in mind'),
        tr(
          'Ahora entra la mitad de luz que en verano: si en invierno llega justa, en primavera mejorará.',
          'Right now there is half the light of summer: if it is just enough in winter, it will improve in spring.',
        ),
      );
    }
    add(
      tr('Gírala cada semana', 'Turn it every week'),
      tr(
        'Un cuarto de vuelta cada semana para que no crezca torcida hacia la ventana.',
        'A quarter turn every week so it does not grow leaning towards the window.',
      ),
    );
  } else if (status === 'high') {
    if (outdoor) {
      add(
        tr('Dale sombra en las horas centrales', 'Shade it in the middle of the day'),
        tr(
          'Entre las 12 y las 17 h, ponla en semisombra o tápala con una malla de sombreo del 30–50 %.',
          'Between 12:00 and 17:00, move it to partial shade or cover it with 30–50 % shade cloth.',
        ),
      );
    } else {
      if ((setup.window === sunny || setup.window === 'west') && (setup.distance === 'touching' || setup.distance === 'near')) {
        add(
          tr('Sepárala de la ventana', 'Move it away from the window'),
          tr(
            'Aléjala 1–2 m o pon un visillo fino: tendrá mucha luz pero sin quemarse.',
            'Move it 1–2 m back or add a sheer curtain: plenty of light without burning.',
          ),
        );
      } else {
        add(
          tr('Filtra la luz', 'Filter the light'),
          tr(
            'Un visillo fino entre la ventana y la planta reduce la luz a la mitad.',
            'A sheer curtain between the window and the plant halves the light.',
          ),
        );
      }
      if (setup.window === 'west') {
        add(
          tr('Mejor una ventana este', 'An east-facing window is better'),
          tr(
            'El sol de la tarde es el que más calienta y quema; el de la mañana es suave.',
            'Afternoon sun is the hottest and burns the most; morning sun is gentle.',
          ),
        );
      }
    }
    if (setup.artificial === 'grow') {
      add(
        tr('Aleja la lámpara o reduce las horas', 'Raise the light or cut the hours'),
        tr('A 40–50 cm y 10–12 horas al día.', 'At 40–50 cm and 10–12 hours a day.'),
      );
    }
    add(
      tr('Cambios poco a poco', 'Change things gradually'),
      tr(
        'Si la mueves a más o menos luz, hazlo en 1–2 semanas para que se acostumbre.',
        'If you move it to more or less light, do it over 1–2 weeks so it can adjust.',
      ),
    );
  } else {
    add(
      tr('Está en buen sitio', 'It is in a good spot'),
      tr(
        'Déjala donde está. Gírala un cuarto de vuelta cada semana para que crezca recta.',
        'Leave it where it is. Give it a quarter turn every week so it grows straight.',
      ),
    );
    if (winter) {
      add(
        tr('Vuelve a medir en verano', 'Measure again in summer'),
        tr('En verano entra el doble de luz: comprueba que no se pasa.', 'Summer brings twice the light: check it is not too much.'),
      );
    }
  }

  const est = estimated ? tr(' (estimado)', ' (estimated)') : '';
  const summary =
    status === 'low'
      ? tr(
          `${plantName} recibe unos ${fmt(lux)} lux${est} y necesita al menos ${fmt(range.min)}. Le falta luz.`,
          `${plantName} gets about ${fmt(lux)} lux${est} and needs at least ${fmt(range.min)}. It needs more light.`,
        )
      : status === 'high'
        ? tr(
            `${plantName} recibe unos ${fmt(lux)} lux${est} y por encima de ${fmt(range.max)} puede quemarse.`,
            `${plantName} gets about ${fmt(lux)} lux${est}; above ${fmt(range.max)} it can scorch.`,
          )
        : tr(
            `${plantName} recibe unos ${fmt(lux)} lux${est}: dentro de lo que necesita (${fmt(range.min)}–${fmt(range.max)}).`,
            `${plantName} gets about ${fmt(lux)} lux${est}: within what it needs (${fmt(range.min)}–${fmt(range.max)}).`,
          );

  const signs =
    status === 'high'
      ? tr(
          'Señales de exceso de luz: manchas blancas o marrones secas, hojas amarillentas o descoloridas del lado de la ventana, bordes quemados.',
          'Signs of too much light: dry white or brown patches, yellowed or bleached leaves on the window side, scorched edges.',
        )
      : tr(
          'Señales de falta de luz: tallos largos y finos, hojas nuevas más pequeñas, se inclina hacia la ventana y pierde el color o el variegado.',
          'Signs of too little light: long thin stems, smaller new leaves, leaning towards the window and losing colour or variegation.',
        );

  return { status, lux, estimated, summary, actions, idealPlace: idealPlaceFor(range, southern), signs };
}
