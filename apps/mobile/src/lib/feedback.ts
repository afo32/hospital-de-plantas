import {
  feedbackListSchema,
  type CreateFeedbackInput,
  type FeedbackList,
  type FeedbackStatus,
} from '@hdp/shared';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { api } from './api';

/** Envía una sugerencia (idea, cambio, fallo…). Añade la versión de la app y el sistema. */
export async function sendFeedback(input: Pick<CreateFeedbackInput, 'type' | 'message' | 'contactOk'>): Promise<void> {
  const version = Application.nativeApplicationVersion
    ? `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion ?? '?'})`
    : undefined;
  await api('/feedback', {
    method: 'POST',
    body: { ...input, appVersion: version, platform: `${Platform.OS} ${Platform.Version}`.slice(0, 30) },
  });
}

/** Solo administradores: sugerencias recibidas. */
export async function getFeedbackList(): Promise<FeedbackList> {
  return feedbackListSchema.parse(await api('/feedback'));
}

/** Solo administradores: marcar como nueva / leída / hecha. */
export async function setFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  await api(`/feedback/${id}`, { method: 'PATCH', body: { status } });
}
