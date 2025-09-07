import { FastifyInstance } from 'fastify';
import { chatService } from '../services/chatService.js';
import { createChatSchema, paginationSchema } from '../schemas/io.js';
import { z } from 'zod';

// Infer types from your existing Zod schemas
type CreateChatBody = z.infer<typeof createChatSchema>;
type PageQuery = z.infer<typeof paginationSchema>;
type ChatIdParams = { chatId: string };

export async function chatRoutes(fastify: FastifyInstance) {
  // Create new chat
  fastify.post<{
    Body: CreateChatBody;
  }>(
    '/chats',
    {
      schema: {
        body: createChatSchema as unknown, // keep using your Zod schema at runtime
        response: {
          200: {
            type: 'object',
            properties: {
              chatId: { type: 'string' },
              title: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
    async (request) => {
      const { title } = request.body;
      return chatService.createChat(title);
    }
  );

  // List chats
  fastify.get<{
    Querystring: PageQuery;
  }>(
    '/chats',
    {
      schema: {
        querystring: paginationSchema as unknown,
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
                },
              },
              nextCursor: { type: 'string' },
            },
          },
        },
      },
    },
    async (request) => {
      const { limit, cursor } = request.query;
      return chatService.listChats(limit, cursor);
    }
  );

  // Get chat messages
  fastify.get<{
    Params: ChatIdParams;
    Querystring: PageQuery;
  }>(
    '/chats/:chatId/messages',
    {
      schema: {
        params: {
          type: 'object',
          properties: { chatId: { type: 'string' } },
          required: ['chatId'],
        },
        querystring: paginationSchema as unknown,
      },
    },
    async (request) => {
      const { chatId } = request.params;
      const { limit, cursor } = request.query;
      return chatService.getChatMessages(chatId, limit, cursor);
    }
  );

  // Delete chat
  fastify.delete<{
    Params: ChatIdParams;
  }>(
    '/chats/:chatId',
    {
      schema: {
        params: {
          type: 'object',
          properties: { chatId: { type: 'string' } },
          required: ['chatId'],
        },
        response: {
          200: {
            type: 'object',
            properties: { ok: { type: 'boolean' } },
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
