import type Anthropic from '@anthropic-ai/sdk';
import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { env } from '../config/env.js';
import { askStructured } from './ask.js';

const schema = z.object({ ok: z.boolean() });

function fakeClient(failFor: string | null) {
  const calls: string[] = [];
  const client = {
    messages: {
      parse: async (body: { model: string }) => {
        calls.push(body.model);
        if (body.model === failFor) throw new Error('respuesta incompleta');
        return { parsed_output: { ok: true }, stop_reason: 'end_turn' };
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}

const logger = new Logger('test');
const base = { schema, system: 's', content: 'c', maxTokens: 100 };

describe('askStructured con modelo propio', () => {
  it('usa el modelo pedido', async () => {
    const { client, calls } = fakeClient(null);
    await expect(askStructured(client, logger, { ...base, model: 'claude-haiku-5-5' })).resolves.toEqual({ ok: true });
    expect(calls).toEqual(['claude-haiku-5-5']);
  });

  it('si falla, reintenta una vez con ANTHROPIC_MODEL', async () => {
    const { client, calls } = fakeClient('claude-haiku-5-5');
    await expect(askStructured(client, logger, { ...base, model: 'claude-haiku-5-5' })).resolves.toEqual({ ok: true });
    expect(calls).toEqual(['claude-haiku-5-5', env.ANTHROPIC_MODEL]);
  });

  it('sin modelo propio no hay reintento', async () => {
    const { client, calls } = fakeClient(env.ANTHROPIC_MODEL);
    await expect(askStructured(client, logger, base)).rejects.toThrow('respuesta incompleta');
    expect(calls).toEqual([env.ANTHROPIC_MODEL]);
  });
});
