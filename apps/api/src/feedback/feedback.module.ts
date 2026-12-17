import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  createFeedbackSchema,
  m,
  tr,
  updateFeedbackSchema,
  type CreateFeedbackInput,
  type FeedbackItem,
  type FeedbackList,
  type FeedbackStatus,
  type UpdateFeedbackInput,
} from '@hdp/shared';
import { z } from 'zod';
import { CurrentUserId } from '../auth/current-user.decorator.js';
import { currentLang } from '../common/lang.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isAdminEmail } from '../users/users.service.js';

/** Máximo de sugerencias por persona y día (para que nadie llene la tabla). */
const DAILY_LIMIT = 10;

/**
 * Sugerencias de la gente (ideas, cambios, fallos…).
 * Cualquiera puede enviarlas; solo ADMIN_EMAILS puede leerlas y marcarlas.
 */
@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, input: z.output<typeof createFeedbackSchema>): Promise<void> {
    const since = new Date(Date.now() - 24 * 3600_000);
    const today = await this.prisma.feedback.count({ where: { userId, createdAt: { gte: since } } });
    if (today >= DAILY_LIMIT) {
      throw new ForbiddenException(
        tr('Ya has enviado muchas sugerencias hoy. ¡Gracias! Vuelve a intentarlo mañana.', "You've sent a lot of suggestions today. Thank you! Try again tomorrow."),
      );
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    await this.prisma.feedback.create({
      data: {
        userId,
        type: input.type,
        message: input.message,
        email: input.contactOk ? (user?.email ?? null) : null,
        lang: currentLang(),
        appVersion: input.appVersion || null,
        platform: input.platform || null,
      },
    });
    this.logger.log(`Sugerencia nueva (${input.type}): ${input.message.slice(0, 120).replace(/\s+/g, ' ')}`);
  }

  private async assertAdmin(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user || !isAdminEmail(user.email)) {
      throw new ForbiddenException(tr('Solo para administradores.', 'Admins only.'));
    }
  }

  async list(userId: string): Promise<FeedbackList> {
    await this.assertAdmin(userId);
    const [rows, newCount] = await Promise.all([
      this.prisma.feedback.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: { user: { select: { name: true } } },
      }),
      this.prisma.feedback.count({ where: { status: 'new' } }),
    ]);
    return {
      newCount,
      items: rows.map(
        (f): FeedbackItem => ({
          id: f.id,
          type: f.type as FeedbackItem['type'],
          message: f.message,
          status: f.status as FeedbackStatus,
          userName: f.user?.name ?? null,
          email: f.email,
          lang: f.lang,
          appVersion: f.appVersion,
          platform: f.platform,
          createdAt: f.createdAt.toISOString(),
        }),
      ),
    };
  }

  async setStatus(userId: string, id: string, status: FeedbackStatus): Promise<void> {
    await this.assertAdmin(userId);
    const { count } = await this.prisma.feedback.updateMany({ where: { id }, data: { status } });
    if (!count) throw new NotFoundException(tr('No existe esa sugerencia.', "That suggestion doesn't exist."));
  }
}

@ApiTags('sugerencias')
@ApiBearerAuth()
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  /** { type: "idea" | "change" | "bug" | "other", message, contactOk?, appVersion?, platform? } */
  @Post()
  @HttpCode(204)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async create(@CurrentUserId() userId: string, @Body({ schema: createFeedbackSchema }) body: CreateFeedbackInput): Promise<void> {
    await this.feedback.create(userId, createFeedbackSchema.parse(body));
  }

  /** Solo administradores: las últimas 200 sugerencias. */
  @Get()
  list(@CurrentUserId() userId: string): Promise<FeedbackList> {
    return this.feedback.list(userId);
  }

  /** Solo administradores: { status: "new" | "read" | "done" } */
  @Patch(':id')
  @HttpCode(204)
  async update(
    @CurrentUserId() userId: string,
    @Param('id', { schema: z.uuid(m('Id no válido', 'Invalid id')) }) id: string,
    @Body({ schema: updateFeedbackSchema }) body: UpdateFeedbackInput,
  ): Promise<void> {
    await this.feedback.setStatus(userId, id, body.status);
  }
}

@Module({ controllers: [FeedbackController], providers: [FeedbackService] })
export class FeedbackModule {}
