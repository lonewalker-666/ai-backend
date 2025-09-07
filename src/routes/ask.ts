import { FastifyInstance } from 'fastify';
import { messageService } from '../services/messageService.js';
import { askRequestSchema } from '../schemas/io.js';
import { SSEStream } from '../utils/sse.js';
import { z } from 'zod';

// Infer the body type from your existing schema (no runtime change)
type AskBody = z.infer<typeof askRequestSchema>;
type AskParams = { chatId: string };

export async function askRoutes(fastify: FastifyInstance) {
  fastify.post<{
    Params: AskParams;
    Body: AskBody;
    Reply: unknown;
  }>(
    '/chats/:chatId/ask',
    {
      schema: {
        params: {
          type: 'object',
          properties: { chatId: { type: 'string' } },
          required: ['chatId'],
        },
        body: askRequestSchema as unknown, // keep your existing schema reference
      },
    },
    async (request, reply) => {
      const { chatId } = request.params;
      const params = request.body;

      if (params.stream) {
        const sseStream = new SSEStream(reply);

        try {
          const result = await messageService.askAI({
            ...params,
            chatId,
            sseStream,
          });

          sseStream.write('result', result);
          sseStream.end();
          // Important: return to satisfy handler signature (no further reply)
          return;
        } catch (error: unknown) {
          const err = (error ?? {}) as { code?: string; message?: string };
          sseStream.write('error', {
            error: {
              code: err.code ?? 'UNKNOWN_ERROR',
              message: err.message ?? 'Unknown error',
            },
          });
          sseStream.end();
          return;
        }
      } else {
        const result = await messageService.askAI({ ...params, chatId });
        return result;
      }
    }
  );
}
