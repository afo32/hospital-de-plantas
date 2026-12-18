import { currentLang, type Lang, loc } from '@hdp/shared';
import { speciesName, commonNameOf } from '../species/names.js';
import { tr } from '@hdp/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  type CreatePropagationInput,
  createPropagationSchema,
  type DetectStageInput,
  type StageDetection,
  type GuideStatus,
  PROPAGATION_METHODS,
  type PropagationDetail,
  propagationGuideSchema,
  type PropagationLogInput,
  type PropagationMethod,
  type PropagationSummary,
  speciesProfileSchema,
  type UpdatePropagationInput,
} from '@hdp/shared';
import { monthOf } from '../common/days.js';
import { env } from '../config/env.js';
import { GardenService } from '../garden/garden.service.js';
import type { Propagation, Species } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { UsageService } from '../usage/usage.service.js';
import { GuideGenerator } from './guide.generator.js';
import { StageDetector } from './stage.detector.js';
import { currentTasks, daysBetween, parseDone, parsePlan, taskKey } from './schedule.js';

const GUIDE_VERSION = 1;
type Row = Propagation & { species: Species };

@Injectable()
export class PropagationService {
  private readonly logger = new Logger(PropagationService.name);
  private readonly generating = new Map<string, Promise<void>>();
  private readonly failures = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly garden: GardenService,
    private readonly storage: StorageService,
    private readonly usage: UsageService,
    private readonly generator: GuideGenerator,
    private readonly detector: StageDetector,
  ) {}

  /* ---------- Guías ---------- */

  async guide(userId: string, speciesId: string, method: PropagationMethod, retry = false): Promise<GuideStatus> {
    const species = await this.prisma.species.findUnique({ where: { id: speciesId } });
    if (!species) throw new NotFoundException(tr('Especie no encontrada', 'Species not found'));
    const base = { speciesId, method };
    const lang = currentLang();
    const cached = await this.prisma.propagationGuide.findUnique({
      where: { speciesId_method_language: { speciesId, method, language: lang } },
    });
    const parsed = cached && cached.version >= GUIDE_VERSION ? propagationGuideSchema.safeParse(cached.guide) : null;
    if (parsed?.success) return { ...base, status: 'ready', guide: parsed.data, message: null };

    if (!this.generator.enabled) {
      return { ...base, status: 'unavailable', guide: null, message: tr(
          'Las guías con IA no están configuradas en el servidor (falta ANTHROPIC_API_KEY).',
          'AI guides are not set up on the server (ANTHROPIC_API_KEY is missing).',
        ),
      };
    }
    const key = `${speciesId}:${method}:${lang}`;
    const failure = this.failures.get(key);
    if (failure && !retry && !this.generating.has(key)) return { ...base, status: 'failed', guide: null, message: failure };

    if (!this.generating.has(key)) {
      if ((await this.usage.used(userId, 'guide')) >= env.GUIDE_DAILY_LIMIT) {
        return {
          ...base,
          status: 'failed',
          guide: null,
          message: tr(
            `Has pedido ${env.GUIDE_DAILY_LIMIT} guías nuevas hoy. Vuelve mañana (las que ya existen se pueden usar sin límite).`,
            `You've requested ${env.GUIDE_DAILY_LIMIT} new guides today. Come back tomorrow (existing guides can be used without limit).`,
          ),
        };
      }
      await this.usage.record(userId, 'guide', env.GUIDE_DAILY_LIMIT);
      this.startGeneration(species, method, lang);
    }
    return { ...base, status: 'generating', guide: null, message: null };
  }

  private startGeneration(species: Species, method: PropagationMethod, lang: Lang): void {
    const key = `${species.id}:${method}:${lang}`;
    this.failures.delete(key);
    const source = (lang === 'en' ? species.profileEn : null) ?? species.profileEs;
    const profile = speciesProfileSchema.shape.sections.safeParse((source as { sections?: unknown } | null)?.sections);
    const reference = profile.success
      ? [profile.data.fromSeed.body, profile.data.propagation.body].join('\n\n')
      : null;
    const job = (async () => {
      try {
        const guide = await this.generator.generate({
          scientificName: species.scientificName,
          commonName: commonNameOf(species),
          method,
          reference,
          lang,
        });
        await this.prisma.propagationGuide.upsert({
          where: { speciesId_method_language: { speciesId: species.id, method, language: lang } },
          create: { speciesId: species.id, method, language: lang, guide, version: GUIDE_VERSION },
          update: { guide, version: GUIDE_VERSION },
        });
      } catch (err) {
        this.logger.error(`No se pudo generar la guía ${key}: ${(err as Error).message}`);
        this.failures.set(key, tr('No se pudo escribir la guía. Vuelve a intentarlo en un momento.', "The guide couldn't be written. Try again in a moment."));
      } finally {
        this.generating.delete(key);
      }
    })();
    this.generating.set(key, job);
  }

  /* ---------- Crianzas ---------- */

  private label(p: Row): string {
    if (p.name) return p.name;
    const species = speciesName(p.species);
    const found = PROPAGATION_METHODS.find((m) => m.value === p.method);
    const method = found ? loc(found).toLowerCase() : p.method;
    return `${species} (${method})`;
  }

  private summary(p: Row, today: string): PropagationSummary {
    const plan = parsePlan(p.plan);
    const stage = plan?.stages[p.stageIndex];
    const tasks = plan ? currentTasks(plan, p.stageIndex, p.stageStartDay, parseDone(p.tasksDone), today) : [];
    return {
      id: p.id,
      gardenId: p.gardenId,
      name: this.label(p),
      speciesId: p.speciesId,
      speciesName: speciesName(p.species),
      imageUrl: p.species.imageUrl,
      method: p.method as PropagationMethod,
      status: p.status as PropagationSummary['status'],
      startDay: p.startDay,
      day: daysBetween(p.startDay, today),
      stageIndex: p.stageIndex,
      stageCount: plan?.stages.length ?? 0,
      stageTitle: stage?.title ?? '',
      dayInStage: daysBetween(p.stageStartDay, today),
      stageMinDays: stage?.minDays ?? 0,
      stageMaxDays: stage?.maxDays ?? 0,
      count: p.count,
      successCount: p.successCount,
      dueTasks: p.status === 'active' ? tasks.filter((t) => t.due).length : 0,
      plantId: p.plantId,
    };
  }

  private async load(userId: string, id: string, write = false): Promise<Row> {
    const p = await this.prisma.propagation.findUnique({ where: { id }, include: { species: true } });
    if (!p) throw new NotFoundException(tr('Crianza no encontrada', 'Propagation not found'));
    await this.garden.assertGarden(userId, p.gardenId, write);
    return p;
  }

  async list(userId: string, gardenId: string): Promise<PropagationSummary[]> {
    await this.garden.assertGarden(userId, gardenId);
    const { today } = await this.garden.todayFor(userId);
    const rows = await this.prisma.propagation.findMany({
      where: { gardenId },
      include: { species: true },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });
    // Primero las activas; dentro, las que tienen tareas hoy.
    return rows
      .map((r) => this.summary(r, today))
      .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || b.dueTasks - a.dueTasks);
  }

  async create(userId: string, gardenId: string, raw: CreatePropagationInput): Promise<PropagationDetail> {
    const input = createPropagationSchema.parse(raw);
    await this.garden.assertGarden(userId, gardenId, true);
    const active = await this.prisma.propagation.count({ where: { gardenId, status: 'active' } });
    if (active >= 50) throw new ConflictException(tr('Tienes 50 crianzas en marcha: termina alguna antes de empezar otra.', 'You have 50 propagations under way: finish one before starting another.'));
    const cached = await this.prisma.propagationGuide.findUnique({
      where: { speciesId_method_language: { speciesId: input.speciesId, method: input.method, language: currentLang() } },
    });
    const guide = cached ? propagationGuideSchema.safeParse(cached.guide) : null;
    if (!guide?.success) throw new ConflictException(
        tr(
          'La guía de esta especie aún no está lista. Espera a que se escriba y vuelve a intentarlo.',
          'The guide for this species is not ready yet. Wait for it to be written and try again.',
        ),
      );
    const { today } = await this.garden.todayFor(userId);
    const startDay = input.startDay && input.startDay <= today ? input.startDay : today;
    // Ya en marcha: empieza directamente en la etapa en la que está.
    const stageIndex = Math.min(input.stageIndex ?? 0, guide.data.stages.length - 1);
    let stageStartDay = input.stageStartDay && input.stageStartDay <= today ? input.stageStartDay : startDay;
    if (stageStartDay < startDay) stageStartDay = startDay;
    const created = await this.prisma.propagation.create({
      data: {
        gardenId,
        speciesId: input.speciesId,
        method: input.method,
        name: input.name || null,
        count: input.count,
        successCount: input.successCount !== undefined ? Math.min(input.successCount, input.count) : null,
        startDay,
        stageIndex,
        stageStartDay,
        plan: guide.data,
        createdById: userId,
      },
    });
    if (stageIndex > 0 || input.photos.length || input.note) {
      const keys = await this.storage.putImages('prop', created.id, input.photos);
      const stage = guide.data.stages[stageIndex]!;
      const intro =
        stageIndex > 0
          ? tr(
              `Añadida ya en marcha, en la etapa ${stageIndex + 1} «${stage.title}».`,
              `Added already under way, at stage ${stageIndex + 1} “${stage.title}”.`,
            )
          : tr('Así está al empezar.', 'How it looks at the start.');
      await this.prisma.propagationLog.create({
        data: {
          propagationId: created.id,
          authorId: userId,
          kind: stageIndex > 0 ? 'stage' : 'note',
          stageIndex,
          text: input.note ? `${intro}\n${input.note}` : intro,
          photoKeys: keys,
        },
      });
    }
    return this.detail(userId, created.id);
  }

  /** Crianza ya empezada fuera de la app: la IA mira las fotos y dice en qué etapa de la guía está. */
  async detectStage(userId: string, speciesId: string, method: PropagationMethod, input: DetectStageInput): Promise<StageDetection> {
    if (!this.detector.enabled) {
      throw new ServiceUnavailableException(
        tr('La detección con IA no está configurada en el servidor (falta ANTHROPIC_API_KEY).', 'AI detection is not set up on the server (ANTHROPIC_API_KEY is missing).'),
      );
    }
    const species = await this.prisma.species.findUnique({ where: { id: speciesId } });
    if (!species) throw new NotFoundException(tr('Especie no encontrada', 'Species not found'));
    const lang = currentLang();
    const cached = await this.prisma.propagationGuide.findUnique({
      where: { speciesId_method_language: { speciesId, method, language: lang } },
    });
    const guide = cached ? propagationGuideSchema.safeParse(cached.guide) : null;
    if (!guide?.success) {
      throw new ConflictException(tr('La guía de esta especie aún no está lista.', 'The guide for this species is not ready yet.'));
    }
    await this.usage.assertAvailable(userId, 'stage', env.STAGE_DETECT_DAILY_LIMIT);
    let result: StageDetection;
    try {
      result = await this.detector.detect({
        scientificName: species.scientificName,
        commonName: commonNameOf(species),
        method,
        guide: guide.data,
        photos: input.photos,
        notes: input.notes,
        lang,
      });
    } catch (err) {
      this.logger.error(`Detección de etapa falló: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        tr('No se pudieron analizar las fotos. Inténtalo de nuevo o elige la etapa a mano.', "Couldn't analyse the photos. Try again or choose the stage yourself."),
      );
    }
    // Solo cuenta si se pudo ver algo: una foto equivocada no gasta el intento.
    if (result.visible) await this.usage.record(userId, 'stage', env.STAGE_DETECT_DAILY_LIMIT);
    return result;
  }

  async detail(userId: string, id: string): Promise<PropagationDetail> {
    const p = await this.load(userId, id);
    const plan = parsePlan(p.plan);
    if (!plan) throw new ConflictException(tr('El plan de esta crianza está dañado.', 'This propagation plan is damaged.'));
    const { today, southern } = await this.garden.todayFor(userId);
    const logs = await this.prisma.propagationLog.findMany({
      where: { propagationId: id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const authors = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(logs.map((l) => l.authorId).filter((x): x is string => !!x))] } },
      select: { id: true, name: true },
    });
    const startMonth = monthOf(p.startDay);
    const month = southern ? ((startMonth + 5) % 12) + 1 : startMonth;
    return {
      propagation: this.summary(p, today),
      guide: plan,
      today,
      outOfSeason: plan.bestMonths.length > 0 && !plan.bestMonths.includes(month),
      tasks: p.status === 'active' ? currentTasks(plan, p.stageIndex, p.stageStartDay, parseDone(p.tasksDone), today) : [],
      logs: logs.map((l) => ({
        id: l.id,
        kind: l.kind as 'note' | 'stage' | 'done' | 'failed',
        stageIndex: l.stageIndex,
        text: l.text,
        photos: l.photoKeys.map((k) => this.storage.url(k)),
        authorName: authors.find((a) => a.id === l.authorId)?.name ?? null,
        mine: l.authorId === userId,
        createdAt: l.createdAt.toISOString(),
      })),
      canEdit: await this.garden.canWrite(userId, p.gardenId),
    };
  }

  async update(userId: string, id: string, input: UpdatePropagationInput): Promise<PropagationDetail> {
    await this.load(userId, id, true);
    await this.prisma.propagation.update({ where: { id }, data: input });
    return this.detail(userId, id);
  }

  /** Pasar a la siguiente etapa (o volver a la anterior con back). */
  async advance(userId: string, id: string, input: { successCount?: number; back?: boolean }): Promise<PropagationDetail> {
    const p = await this.load(userId, id, true);
    if (p.status !== 'active') throw new ConflictException(tr('Esta crianza ya está terminada.', 'This propagation is already finished.'));
    const plan = parsePlan(p.plan)!;
    const { today } = await this.garden.todayFor(userId);
    const next = input.back ? p.stageIndex - 1 : p.stageIndex + 1;
    if (next < 0) throw new BadRequestException(tr('Ya está en la primera etapa.', 'It is already at the first stage.'));
    if (next >= plan.stages.length) {
      throw new ConflictException(tr('Es la última etapa: cuando esté lista, pásala a Mi jardín o márcala como terminada.', 'This is the last stage: when it is ready, move it to My garden or mark it as finished.'));
    }
    await this.prisma.$transaction([
      this.prisma.propagation.update({
        where: { id },
        data: {
          stageIndex: next,
          stageStartDay: today,
          ...(input.successCount !== undefined ? { successCount: input.successCount } : {}),
        },
      }),
      this.prisma.propagationLog.create({
        data: {
          propagationId: id,
          authorId: userId,
          kind: 'stage',
          stageIndex: next,
          text: input.back
            ? tr(`Vuelta a la etapa «${plan.stages[next]!.title}»`, `Back to the “${plan.stages[next]!.title}” stage`)
            : tr(`Empieza «${plan.stages[next]!.title}»`, `Starts “${plan.stages[next]!.title}”`) +
              (input.successCount !== undefined
                ? tr(` · ${input.successCount} de ${p.count} han salido adelante`, ` · ${input.successCount} of ${p.count} are thriving`)
                : ''),
        },
      }),
    ]);
    return this.detail(userId, id);
  }

  /** Marcar o desmarcar una tarea de la etapa actual como hecha hoy. */
  async toggleTask(userId: string, id: string, stageIndex: number, taskIndex: number): Promise<PropagationDetail> {
    const p = await this.load(userId, id, true);
    const plan = parsePlan(p.plan)!;
    if (stageIndex !== p.stageIndex || !plan.stages[stageIndex]?.tasks[taskIndex]) {
      throw new BadRequestException(tr('Esa tarea no es de la etapa actual.', 'That task is not part of the current stage.'));
    }
    const { today } = await this.garden.todayFor(userId);
    const done = parseDone(p.tasksDone);
    const key = taskKey(stageIndex, taskIndex);
    if (done[key] === today) delete done[key];
    else done[key] = today;
    await this.prisma.propagation.update({ where: { id }, data: { tasksDone: done } });
    return this.detail(userId, id);
  }

  async addLog(userId: string, id: string, input: PropagationLogInput): Promise<PropagationDetail> {
    const p = await this.load(userId, id, true);
    const keys = await this.storage.putImages('prop', id, input.photos ?? []);
    try {
      await this.prisma.propagationLog.create({
        data: { propagationId: id, authorId: userId, kind: 'note', stageIndex: p.stageIndex, text: input.text?.trim() || null, photoKeys: keys },
      });
    } catch (err) {
      await this.storage.remove(keys);
      throw err;
    }
    return this.detail(userId, id);
  }

  async deleteLog(userId: string, id: string, logId: string): Promise<PropagationDetail> {
    await this.load(userId, id, true);
    const log = await this.prisma.propagationLog.findFirst({ where: { id: logId, propagationId: id } });
    if (!log) throw new NotFoundException(tr('Nota no encontrada', 'Note not found'));
    if (log.kind !== 'note' || log.authorId !== userId) throw new ForbiddenException(tr('Solo puedes borrar tus propias notas.', 'You can only delete your own notes.'));
    await this.prisma.propagationLog.delete({ where: { id: logId } });
    await this.storage.remove(log.photoKeys);
    return this.detail(userId, id);
  }

  /** Terminar: ya es una planta (y quizá está en Mi jardín) o no salió. */
  async finish(userId: string, id: string, input: { result: 'done' | 'failed'; plantId?: string; reason?: string }): Promise<PropagationDetail> {
    const p = await this.load(userId, id, true);
    if (input.plantId) {
      const plant = await this.prisma.userPlant.findFirst({ where: { id: input.plantId, gardenId: p.gardenId } });
      if (!plant) throw new BadRequestException(tr('Esa planta no está en el mismo jardín.', 'That plant is not in the same garden.'));
    }
    await this.prisma.$transaction([
      this.prisma.propagation.update({
        where: { id },
        data: { status: input.result, finishedAt: new Date(), plantId: input.plantId ?? p.plantId },
      }),
      this.prisma.propagationLog.create({
        data: {
          propagationId: id,
          authorId: userId,
          kind: input.result,
          stageIndex: p.stageIndex,
          text:
            input.result === 'done'
              ? input.plantId
                ? tr('Ya es una planta: pasa a Mi jardín 🌱', "It's a plant now: moved to My garden 🌱")
                : tr('Crianza terminada 🌱', 'Propagation finished 🌱')
              : `${tr('No salió', "It didn't work out")}${input.reason ? `: ${input.reason}` : ''}`,
        },
      }),
    ]);
    return this.detail(userId, id);
  }

  /** Reabrir una crianza terminada por error. */
  async reopen(userId: string, id: string): Promise<PropagationDetail> {
    await this.load(userId, id, true);
    await this.prisma.propagation.update({ where: { id }, data: { status: 'active', finishedAt: null } });
    return this.detail(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.load(userId, id, true);
    const logs = await this.prisma.propagationLog.findMany({ where: { propagationId: id }, select: { photoKeys: true } });
    await this.prisma.propagation.delete({ where: { id } });
    await this.storage.remove(logs.flatMap((l) => l.photoKeys));
  }

}
