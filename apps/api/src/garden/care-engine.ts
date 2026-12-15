import { tr } from '@hdp/shared';
import type { CarePlan, Climate, SpeciesCare, Weather } from '@hdp/shared';
import { addDays, diffDays, maxDay, minDay, monthName, monthOf, nextMonthStart } from '../common/days.js';

/**
 * Motor de cuidado: reglas deterministas (sin IA) que convierten los datos de la especie
 * y las respuestas del cuestionario en frecuencias, cantidades y fechas.
 * Todas las fórmulas están explicadas en la especificación (sección "Motor de recomendaciones").
 */

export type PlantFacts = {
  location: string; // indoor | outdoor | indoor_night_outdoor_day
  lightLevel: string; // full_sun | partial_sun | bright_indirect | low
  potShape: string; // round | rectangular
  potDiameterCm: number; // diámetro, o ancho si es rectangular
  potHeightCm: number;
  potLengthCm: number | null;
  potMaterial: string | null;
  hasDrainage: boolean;
  plantHeightCm: number | null;
  plantWidthCm: number | null;
  /** Señales de trasplante marcadas por la persona */
  repotSigns?: string[];
};

export type EngineInput = {
  care: SpeciesCare;
  category: string;
  plant: PlantFacts;
  today: string;
  lastWaterDay: string | null;
  lastFertilizeDay: string | null;
  lastRepotDay: string | null;
  /** Día en que llegó a casa si sigue en el plan "Recién llegada" */
  arrivedDay?: string | null;
  snoozedUntil: string | null;
  /** Hemisferio sur: invierte las estaciones */
  southern: boolean;
  /** Últimos eventos de riego/pospuesto, del más reciente al más antiguo */
  recentWaterEvents: ('water' | 'snooze')[];
  /** Tiempo de la zona del usuario (null si no ha indicado ubicación o no hay datos) */
  weather?: Weather | null;
  plantName?: string;
};

const LIGHT_FACTOR = (): Record<string, [number, string]> => ({
  full_sun: [0.75, tr('Mucho sol: se seca antes', 'Lots of sun: dries out faster')],
  partial_sun: [0.9, tr('Sol parcial', 'Partial sun')],
  bright_indirect: [1, ''],
  low: [1.3, tr('Poca luz: tarda más en secarse', 'Low light: slower to dry out')],
});
const LOCATION_FACTOR = (): Record<string, [number, string]> => ({
  outdoor: [0.8, tr('Exterior: viento y sol secan más', 'Outdoors: wind and sun dry it more')],
  indoor_night_outdoor_day: [0.9, tr('Fuera de día: se seca algo antes', 'Outside by day: dries a little faster')],
  indoor: [1, ''],
});
const MATERIAL_FACTOR = (): Record<string, [number, string]> => ({
  terracotta: [0.8, tr('Terracota: transpira y seca antes', 'Terracotta: breathes and dries faster')],
  fabric: [0.75, tr('Maceta de tela: seca muy rápido', 'Fabric pot: dries very fast')],
  plastic: [1, ''],
  glazed_ceramic: [1, ''],
  other: [1, ''],
});
const WATER_FRACTION: Record<SpeciesCare['waterStyle'], number> = {
  keep_moist: 0.25,
  dry_top_2cm: 0.2,
  dry_top_half: 0.18,
  dry_fully: 0.12,
};
const WATER_HOWTO = (): Record<SpeciesCare['waterStyle'], string> => ({
  keep_moist: tr('Que el sustrato no llegue a secarse: riega cuando la superficie empiece a perder humedad.', 'Never let the soil dry out: water when the surface starts to lose moisture.'),
  dry_top_2cm: tr('Riega cuando los 2 primeros cm estén secos (mete el dedo).', 'Water when the top 2 cm are dry (use your finger).'),
  dry_top_half: tr('Riega cuando la mitad superior del sustrato esté seca.', 'Water when the top half of the soil is dry.'),
  dry_fully: tr('Riega solo cuando el sustrato esté seco del todo; en invierno, aún menos.', 'Water only when the soil is completely dry; even less in winter.'),
});

const fmt = (n: number) => n.toLocaleString(tr('es-ES', 'en-GB'), { maximumFractionDigits: 1 });
const round10 = (n: number) => Math.max(30, Math.round(n / 10) * 10);

/** Meses de crecimiento ajustados al hemisferio. */
function growingMonths(care: SpeciesCare, southern: boolean): number[] {
  const months = care.growingMonths.length ? care.growingMonths : [3, 4, 5, 6, 7, 8, 9];
  return southern ? months.map((m) => ((m + 5) % 12) + 1) : months;
}

/** Volumen de la maceta en litros. */
export function potVolumeL(p: PlantFacts): number {
  const cm3 =
    p.potShape === 'rectangular' && p.potLengthCm
      ? p.potLengthCm * p.potDiameterCm * p.potHeightCm
      : Math.PI * (p.potDiameterCm / 2) ** 2 * p.potHeightCm;
  return Math.round((cm3 / 1000) * 10) / 10;
}

export function computeWater(input: EngineInput) {
  const { care, plant, today, southern } = input;
  const factors: string[] = [];
  let days = care.baseWaterDays > 0 ? care.baseWaterDays : 7;

  const growing = growingMonths(care, southern).includes(monthOf(today));
  if (!growing) {
    days *= 1.6;
    factors.push(tr('Época de reposo: riego más espaciado', 'Resting season: water less often'));
  }
  for (const [factor, label] of [
    LIGHT_FACTOR()[plant.lightLevel] ?? [1, ''],
    LOCATION_FACTOR()[plant.location] ?? [1, ''],
    MATERIAL_FACTOR()[plant.potMaterial ?? 'plastic'] ?? [1, ''],
  ] as [number, string][]) {
    days *= factor;
    if (label) factors.push(label);
  }
  // Calor fuerte los próximos 3 días en plantas que están fuera: se seca mucho antes.
  if (input.weather && plant.location !== 'indoor') {
    const next = input.weather.days.filter((d) => d.day >= today).slice(0, 3);
    const avgMax = next.reduce((sum, d) => sum + d.maxC, 0) / Math.max(1, next.length);
    if (next.length && avgMax > 30) {
      days *= 0.7;
      factors.push(tr(`Calor fuerte (${Math.round(avgMax)} °C): riego más frecuente`, `Strong heat (${Math.round(avgMax)} °C): water more often`));
    }
  }
  const sizeFactor = Math.sqrt(Math.max(plant.potDiameterCm, 5) / 15);
  days *= sizeFactor;
  if (sizeFactor > 1.15) factors.push(tr(`Maceta grande (${fmt(plant.potDiameterCm)} cm): guarda más humedad`, `Large pot (${fmt(plant.potDiameterCm)} cm): holds more moisture`));
  if (sizeFactor < 0.85) factors.push(tr(`Maceta pequeña (${fmt(plant.potDiameterCm)} cm): se seca antes`, `Small pot (${fmt(plant.potDiameterCm)} cm): dries out faster`));
  if (!plant.hasDrainage) {
    days *= 1.3;
    factors.push(tr('Sin agujeros de drenaje: riego más espaciado y escaso', 'No drainage holes: water less often and less'));
  }
  const everyDays = Math.min(45, Math.max(1, Math.round(days)));

  const volumeL = potVolumeL(plant);
  const amountMl = round10(volumeL * 1000 * WATER_FRACTION[care.waterStyle] * (plant.hasDrainage ? 1 : 0.6));

  const due = input.lastWaterDay ? addDays(input.lastWaterDay, everyDays) : today;
  const snoozed = input.snoozedUntil && input.snoozedUntil > today ? input.snoozedUntil : null;
  const nextDay = snoozed ? maxDay(due, snoozed)! : due;

  const howTo = plant.hasDrainage
    ? tr(`${WATER_HOWTO()[care.waterStyle]} Unos ${amountMl} ml, despacio y por toda la superficie; vacía el plato a los 15 minutos.`, `${WATER_HOWTO()[care.waterStyle]} About ${amountMl} ml, slowly and over the whole surface; empty the saucer after 15 minutes.`)
    : tr(`${WATER_HOWTO()[care.waterStyle]} Como no drena, echa solo ${amountMl} ml repartidos y nunca más.`, `${WATER_HOWTO()[care.waterStyle]} Since it doesn't drain, add only ${amountMl} ml spread around, and never more.`);

  return { everyDays, amountMl, lastDay: input.lastWaterDay, nextDay, snoozedUntil: snoozed, howTo, factors, volumeL };
}

export function computeFertilize(input: EngineInput): CarePlan['fertilize'] {
  const { care, today, southern, category } = input;
  const product =
    category === 'orchids'
      ? tr('Abono específico de orquídeas, a la mitad de la dosis del envase.', 'Orchid fertilizer, at half the dose on the label.')
      : category === 'cacti' || category === 'succulents'
        ? tr('Abono para cactus (bajo en nitrógeno), a la mitad de la dosis.', 'Cactus fertilizer (low in nitrogen), at half the dose.')
        : category === 'carnivorous'
          ? tr('No la abones: las carnívoras se queman con el abono.', 'Do not fertilize it: carnivorous plants get burned by fertilizer.')
          : category === 'vegetables' || category === 'fruit'
            ? tr('Abono equilibrado; al florecer, uno rico en potasio.', 'Balanced fertilizer; when flowering, one rich in potassium.')
            : tr('Abono líquido equilibrado (p. ej. NPK 3-1-2), a la mitad de la dosis del envase.', 'Balanced liquid fertilizer (e.g. NPK 3-1-2), at half the dose on the label.');

  const every = category === 'carnivorous' ? 0 : Math.round(care.fertilizeEveryDays);
  if (every <= 0) {
    return { everyDays: null, lastDay: input.lastFertilizeDay, nextDay: null, pausedReason: tr('No necesita abono habitual.', 'It does not need regular fertilizer.'), product };
  }

  const months = growingMonths(care, southern);
  const firstGrowing = [...months].sort((a, b) => a - b);
  const nextGrowingStart = (from: string) => {
    for (let i = 0; i < 12; i++) {
      const d = addDays(from, i * 30);
      if (months.includes(monthOf(d))) return monthOf(d) === monthOf(from) ? from : nextMonthStart(from, monthOf(d));
    }
    return nextMonthStart(from, firstGrowing[0] ?? 3);
  };

  let next = input.lastFertilizeDay ? addDays(input.lastFertilizeDay, every) : today;
  let pausedReason: string | null = null;

  // Tras un trasplante, el sustrato nuevo ya trae nutrientes: 6 semanas sin abonar.
  if (input.lastRepotDay) {
    const resume = addDays(input.lastRepotDay, 42);
    if (resume > today) {
      pausedReason = tr(`Trasplantada hace poco: el sustrato nuevo ya la alimenta hasta el ${resume.slice(8)}/${resume.slice(5, 7)}.`, `Recently repotted: the fresh soil feeds it until ${resume.slice(8)}/${resume.slice(5, 7)}.`);
      next = maxDay(next, resume)!;
    }
  }
  // Recién comprada: en el vivero la abonan mucho; un mes sin abono.
  if (input.arrivedDay) {
    const resume = addDays(input.arrivedDay, 30);
    if (resume > today) {
      pausedReason = tr(`Recién llegada: viene bien abonada del vivero. Empieza a abonar a partir del ${resume.slice(8)}/${resume.slice(5, 7)}.`, `Just arrived: it comes well fed from the nursery. Start fertilizing from ${resume.slice(8)}/${resume.slice(5, 7)}.`);
      next = maxDay(next, resume)!;
    }
  }
  if (!months.includes(monthOf(maxDay(next, today)!))) {
    const resume = nextGrowingStart(maxDay(next, today)!);
    pausedReason ??= tr(`En reposo: se retoma en ${monthName(monthOf(resume))}.`, `Resting: resumes in ${monthName(monthOf(resume))}.`);
    next = resume;
  }
  return { everyDays: every, lastDay: input.lastFertilizeDay, nextDay: next, pausedReason, product };
}

export function computePot(input: EngineInput): CarePlan['pot'] {
  const { plant, care } = input;
  const volumeL = potVolumeL(plant);
  if (!plant.hasDrainage) {
    return {
      verdict: 'no_drainage',
      message:
        tr('La maceta no tiene agujeros: el agua se acumula y pudre las raíces. Pon la planta en una maceta de plástico con agujeros dentro de esta (como cubremaceta).', 'The pot has no holes: water collects and rots the roots. Put the plant in a plastic pot with holes inside this one (as a cachepot).'),
      volumeL,
      recommendedDiameterCm: null,
    };
  }
  if (!plant.plantHeightCm && !plant.plantWidthCm) {
    return {
      verdict: 'need_size',
      message: tr('Para saber si la maceta es adecuada, dinos cuánto mide la planta (alto y ancho).', 'To know if the pot is right, tell us how big the plant is (height and width).'),
      volumeL,
      recommendedDiameterCm: null,
    };
  }
  const trailing = ['succulents', 'climbers'].includes(input.category) && (plant.plantWidthCm ?? 0) > (plant.plantHeightCm ?? 0);
  const ideal = trailing || !plant.plantHeightCm ? (plant.plantWidthCm ?? 0) / 2 : plant.plantHeightCm / 3;
  const idealCm = Math.max(8, Math.round(ideal));
  const d = plant.potDiameterCm;

  if (d < idealCm * 0.85) {
    const rec = Math.min(Math.round(d + (care.rootGrowth === 'fast' ? 5 : 3)), idealCm + 3);
    return {
      verdict: 'bigger',
      message: tr(`Se le está quedando pequeña. Pásala a una de unos ${rec} cm (no más de 2–5 cm por encima de la actual), mejor en primavera.`, `It is outgrowing its pot. Move it to one of about ${rec} cm (no more than 2–5 cm bigger than now), ideally in spring.`),
      volumeL,
      recommendedDiameterCm: rec,
    };
  }
  if (d > idealCm * 2) {
    return {
      verdict: 'smaller',
      message: tr(`Es demasiado grande para su tamaño: tanta tierra tarda en secarse y puede pudrir las raíces. Lo ideal serían unos ${idealCm} cm; si la mantienes, riega aún más espaciado y usa sustrato aireado.`, `The pot is too big for its size: that much soil takes long to dry and can rot the roots. About ${idealCm} cm would be ideal; if you keep it, water even less often and use an airy mix.`),
      volumeL,
      recommendedDiameterCm: idealCm,
    };
  }
  return { verdict: 'ok', message: tr('La maceta tiene un tamaño adecuado para la planta.', 'The pot is a good size for the plant.'), volumeL, recommendedDiameterCm: null };
}

export function computeRepot(input: EngineInput, pot: CarePlan['pot']): CarePlan['repot'] {
  const { care, today, southern } = input;
  const everyMonths = Math.max(6, Math.round(care.repotEveryMonths || 18));
  const springMonth = southern ? 9 : 3;
  const inSpring = southern ? [9, 10, 11].includes(monthOf(today)) : [3, 4, 5].includes(monthOf(today));
  const nextSpring = inSpring ? today : nextMonthStart(today, springMonth, 15);

  let next: string | null = input.lastRepotDay ? addDays(input.lastRepotDay, Math.round(everyMonths * 30.4)) : null;
  let note: string;
  if (pot.verdict === 'bigger') {
    next = minDay(next, nextSpring) ?? nextSpring;
    note = tr('Necesita una maceta más grande: hazlo al empezar la primavera.', 'It needs a bigger pot: do it at the start of spring.');
  } else if (!next) {
    note = tr(`No sabemos cuándo se trasplantó. Revisa si salen raíces por los agujeros o el agua no empapa: si es así, toca. Lo normal es cada ${everyMonths} meses.`, `We don't know when it was last repotted. Check whether roots come out of the holes or water doesn't soak in: if so, it's time. Usually every ${everyMonths} months.`);
  } else {
    note = tr(`Cada ${everyMonths} meses, preferiblemente en primavera.`, `Every ${everyMonths} months, ideally in spring.`);
  }
  // Si cae fuera de primavera, se mueve a la siguiente primavera.
  if (next) {
    const m = monthOf(next);
    const ok = southern ? [9, 10, 11].includes(m) : [3, 4, 5].includes(m);
    if (!ok) next = next < nextSpring ? nextSpring : nextMonthStart(next, springMonth, 15);
    if (next < today) next = inSpring ? today : nextSpring;
  }

  // Lo que la persona ha visto en la planta manda sobre el calendario.
  const signs = input.plant.repotSigns ?? [];
  if (signs.length >= 2) {
    next = today;
    note = inSpring
      ? tr(`Has marcado ${signs.length} señales: necesita trasplante ya. Es buena época.`, `You ticked ${signs.length} signs: it needs repotting now. It's a good time.`)
      : tr(`Has marcado ${signs.length} señales: necesita trasplante. Si puedes, hazlo ya; en pleno invierno y con la planta parada, puedes esperar a principios de primavera regando con cuidado.`, `You ticked ${signs.length} signs: it needs repotting. Do it now if you can; in midwinter with the plant dormant, you can wait until early spring and water carefully.`);
  } else if (signs.length === 1) {
    next = minDay(next, nextSpring) ?? nextSpring;
    note = tr(`Has marcado 1 señal: aún puede esperar, pero vigílala. Si aparece otra, toca trasplantar. ${note}`, `You ticked 1 sign: it can still wait, but keep an eye on it. If another appears, it's time to repot. ${note}`);
  }
  // Recién comprada: que se adapte 3 semanas antes de cambiarla de maceta (salvo urgencia).
  if (input.arrivedDay && signs.length < 2) {
    const settled = addDays(input.arrivedDay, 21);
    if (settled > today) {
      if (next && next < settled) next = settled;
      note = tr(`Recién llegada: deja que se adapte antes de trasplantarla (a partir del ${settled.slice(8)}/${settled.slice(5, 7)}). ${note}`, `Just arrived: let it settle in before repotting (from ${settled.slice(8)}/${settled.slice(5, 7)}). ${note}`);
    }
  }
  return { everyMonths, lastDay: input.lastRepotDay, nextDay: next, note, signs, urgent: signs.length >= 2 };
}

const r = (n: number) => Math.round(n);

/** Interior, exterior, o fuera de día y dentro de noche, según el tiempo de hoy y la tolerancia de la especie. */
export function computeClimate(input: EngineInput): Climate | null {
  const { weather, care, plant, today } = input;
  if (!weather) return null;
  const todayW = weather.days.find((d) => d.day === today) ?? weather.days[0];
  const tomorrow = weather.days.find((d) => d.day > (todayW?.day ?? today));
  if (!todayW) return null;

  const nowC = weather.current.tempC;
  const maxC = todayW.maxC;
  // La mínima de "esta noche" es la de la madrugada siguiente.
  const nightC = Math.min(tomorrow?.minC ?? todayW.minC, todayW.minC);
  const frost = nightC <= 0 && !care.frostTolerant;
  const base = { nowC, todayMaxC: maxC, tonightMinC: nightC, place: weather.place };
  const outside = plant.location !== 'indoor';
  const name = input.plantName ?? 'la planta';

  // Avisos de los próximos 6 días para plantas que están fuera.
  const alerts: Climate['alerts'] = [];
  if (outside) {
    const days = weather.days.filter((d) => d.day >= today).slice(0, 7);
    for (let i = 0; i < days.length - 1; i++) {
      const d = days[i]!;
      const night = days[i + 1]!.minC;
      if (night < care.tempMinC || (night <= 0 && !care.frostTolerant)) {
        alerts.push({
          day: d.day,
          message: tr(`Esta noche ${r(night)} °C: mete ${name} dentro (aguanta hasta ${care.tempMinC} °C).`, `Tonight ${r(night)} °C: bring ${name} inside (it copes down to ${care.tempMinC} °C).`),
        });
      } else if (d.maxC > care.tempMaxC) {
        alerts.push({ day: d.day, message: tr(`${r(d.maxC)} °C: pon ${name} a la sombra en las horas centrales.`, `${r(d.maxC)} °C: move ${name} into the shade in the middle of the day.`) });
      }
    }
  }

  let verdict: Climate['verdict'];
  let title: string;
  let message: string;
  const range = tr(`entre ${care.tempMinC} y ${care.tempMaxC} °C (ideal ${care.tempIdealMinC}–${care.tempIdealMaxC} °C)`, `between ${care.tempMinC} and ${care.tempMaxC} °C (ideally ${care.tempIdealMinC}–${care.tempIdealMaxC} °C)`);

  if (!outside) {
    verdict = 'indoor_ok';
    title = tr('Bien dentro de casa', 'Fine indoors');
    message =
      nightC >= care.tempMinC + 2 && maxC <= care.tempIdealMaxC + 3 && !frost
        ? tr(`Fuera hoy ${r(nightC)}–${r(maxC)} °C: podría estar en el exterior si le das la luz que necesita.`, `Outside today ${r(nightC)}–${r(maxC)} °C: it could go outdoors if you give it the light it needs.`)
        : nightC < care.tempMinC || frost
          ? tr(`Fuera hoy ${r(nightC)}–${r(maxC)} °C: demasiado frío para sacarla. Dentro, mantenla ${range}, lejos de radiadores y corrientes.`, `Outside today ${r(nightC)}–${r(maxC)} °C: too cold to take it out. Indoors, keep it ${range}, away from radiators and draughts.`)
          : tr(`Fuera hoy ${r(nightC)}–${r(maxC)} °C. Dentro, mantenla ${range}.`, `Outside today ${r(nightC)}–${r(maxC)} °C. Indoors, keep it ${range}.`);
  } else if (maxC < care.tempMinC || (frost && maxC < care.tempIdealMinC)) {
    verdict = 'keep_inside';
    title = tr('Hoy, mejor dentro', 'Better indoors today');
    message = tr(`Fuera no pasará de ${r(maxC)} °C${frost ? ' y helará' : ''}; ${name} vive bien ${range}.`, `Outside it won't go above ${r(maxC)} °C${frost ? ' and there will be frost' : ''}; ${name} does well ${range}.`);
  } else if (nightC < care.tempMinC || frost) {
    verdict = 'day_out_night_in';
    title = tr('Fuera de día, dentro de noche', 'Outside by day, inside at night');
    message = tr(`De día llegará a ${r(maxC)} °C, pero esta noche bajará a ${r(nightC)} °C. Si está fuera, métela al atardecer.`, `It will reach ${r(maxC)} °C by day, but tonight it will drop to ${r(nightC)} °C. If it's outside, bring it in at dusk.`);
  } else if (maxC > care.tempMaxC || (todayW.uvMax >= 8 && care.luxMax <= 20_000)) {
    verdict = 'shade_midday';
    title = tr('Sombra en las horas centrales', 'Shade in the middle of the day');
    message =
      maxC > care.tempMaxC
        ? tr(`Hoy ${r(maxC)} °C: por encima de lo que aguanta (${care.tempMaxC} °C). Sombra y riego temprano.`, `Today ${r(maxC)} °C: above what it tolerates (${care.tempMaxC} °C). Shade and early watering.`)
        : tr(`Índice UV ${r(todayW.uvMax)}: el sol de mediodía puede quemar sus hojas.`, `UV index ${r(todayW.uvMax)}: the midday sun can scorch its leaves.`);
  } else {
    verdict = 'ok_outside';
    title = tr('Hoy está bien fuera', 'Fine outside today');
    message = tr(`Entre ${r(nightC)} y ${r(maxC)} °C: dentro de lo que tolera (${care.tempMinC}–${care.tempMaxC} °C).`, `Between ${r(nightC)} and ${r(maxC)} °C: within what it tolerates (${care.tempMinC}–${care.tempMaxC} °C).`);
  }
  return { verdict, title, message, ...base, alerts };
}

/** Plan completo de cuidado de una planta. */
export function computeCarePlan(input: EngineInput): CarePlan {
  const water = computeWater(input);
  const pot = computePot(input);
  const repot = computeRepot(input, pot);
  const fertilize = computeFertilize(input);

  const suggestions: string[] = [];
  if (input.recentWaterEvents[0] === 'snooze' && input.recentWaterEvents[1] === 'snooze') {
    suggestions.push(
      tr(`Has pospuesto el riego dos veces seguidas. Si la tierra sigue húmeda, puede que necesite menos agua: revisa la luz y el tamaño de la maceta.`, `You've snoozed watering twice in a row. If the soil is still damp, it may need less water: check the light and the pot size.`),
    );
  }
  if (input.care.luxMin >= 10_000 && input.plant.lightLevel === 'low') {
    suggestions.push(tr('Esta planta necesita mucha más luz de la que recibe: acércala a una ventana luminosa.', 'This plant needs much more light than it gets: move it near a bright window.'));
  }
  if (input.care.luxMax <= 10_000 && input.plant.lightLevel === 'full_sun') {
    suggestions.push(tr('El sol directo todo el día puede quemar sus hojas: mejor luz filtrada o semisombra.', 'All-day direct sun can scorch its leaves: filtered light or partial shade is better.'));
  }
  const rainToday = input.weather?.days.find((d) => d.day === input.today)?.rainMm ?? 0;
  if (input.plant.location === 'outdoor' && rainToday >= 5 && water.nextDay <= input.today) {
    suggestions.push(tr(`Hoy se esperan ${Math.round(rainToday)} mm de lluvia: si está al descubierto, puedes saltarte el riego.`, `${Math.round(rainToday)} mm of rain expected today: if it's uncovered, you can skip watering.`));
  }
  if (input.lastWaterDay && diffDays(input.lastWaterDay, input.today) > water.everyDays * 2) {
    suggestions.push(tr('Hace mucho que no se riega: comprueba la humedad antes y, si está muy seca, riega en dos tandas.', `It hasn't been watered in a long time: check the moisture first and, if it's very dry, water in two goes.`));
  }

  const { volumeL: _v, ...waterPlan } = water;
  return { water: waterPlan, fertilize, repot, pot, climate: computeClimate(input), suggestions };
}
