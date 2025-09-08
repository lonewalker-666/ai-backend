import { FastifyInstance } from 'fastify';
import { chatService } from '../services/chatService.js';
import { createChatSchema, paginationSchema } from '../schemas/io.js';
import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

// Types only
type CreateChatBody = z.infer<typeof createChatSchema>;
type PageQuery = z.infer<typeof paginationSchema>;
type ChatIdParams = { chatId: string };

// 👇 Inline JSON Schemas (no $ref at root)
const createChatBodyJson = zodToJsonSchema(createChatSchema, {
  name: 'CreateChatBody',
  $refStrategy: 'none',
});
const paginationJson = zodToJsonSchema(paginationSchema, {
  name: 'Pagination',
  $refStrategy: 'none',
});

export async function chatRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: CreateChatBody }>(
    '/chats',
    {
      schema: {
        body: createChatBodyJson as any,
        response: {
          200: {
            type: 'object',
            properties: {
              chatId: { type: 'string' },
              title: { type: 'string' },
              createdAt: { type: 'string' },
            },
            required: ['chatId', 'title', 'createdAt'],
            additionalProperties: false,
          },
        },
      },
    },
    async (request) => {
      const { title } = request.body;
      return chatService.createChat(title);
    }
  );

  fastify.get<{ Querystring: PageQuery }>(
    '/chats',
    {
      schema: {
        querystring: paginationJson as any,
        response: {
          200: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    updatedAt: { type: 'string' },
                    lastMessage: { type: 'string' },
                  },
                  required: ['id', 'title', 'updatedAt', 'lastMessage'],
                  additionalProperties: false,
                },
              },
              // optional string (omit when no next page)
              nextCursor: { type: 'string' },
            },
            required: ['items'],
            additionalProperties: false,
          },
        },
      },
    },
    async (request) => {
      const { limit, cursor } = request.query;
      return chatService.listChats(limit, cursor);
    }
  );

  fastify.get<{ Params: ChatIdParams; Querystring: PageQuery }>(
    '/chats/:chatId/messages',
    {
      schema: {
        params: {
          type: 'object',
          properties: { chatId: { type: 'string' } },
          required: ['chatId'],
          additionalProperties: false,
        },
        querystring: paginationJson as any,
      },
    },
    async (request) => {
      const { chatId } = request.params;
      const { limit, cursor } = request.query;
      return chatService.getChatMessages(chatId, limit, cursor);
    }
  );

  fastify.delete<{ Params: ChatIdParams }>(
    '/chats/:chatId',
    {
      schema: {
        params: {
          type: 'object',
          properties: { chatId: { type: 'string' } },
          required: ['chatId'],
          additionalProperties: false,
        },
        response: {
          200: {
            type: 'object',
            properties: { ok: { type: 'boolean' } },
            required: ['ok'],
            additionalProperties: false,
          },
        },
      },
    },
    async (request) => {
      const { chatId } = request.params;
      return chatService.deleteChat(chatId);
    }
  );
}
