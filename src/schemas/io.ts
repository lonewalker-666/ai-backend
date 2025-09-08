import { z } from 'zod';
import { CONSTANTS } from '../config/constants.js';

export const createChatSchema = z.object({
  title: z.string().optional(),
});

export const askRequestSchema = z.object({
  prompt: z.string().min(1).max(CONSTANTS.MAX_PROMPT_LENGTH),
  temperature: z.number().min(CONSTANTS.MIN_TEMPERATURE).max(CONSTANTS.MAX_TEMPERATURE).default(CONSTANTS.DEFAULT_TEMPERATURE),
  response_length: z.number().int().min(CONSTANTS.MIN_RESPONSE_LENGTH).max(CONSTANTS.MAX_RESPONSE_LENGTH).default(CONSTANTS.DEFAULT_RESPONSE_LENGTH),
  max_tokens: z.number().int().min(CONSTANTS.MIN_MAX_TOKENS).max(CONSTANTS.MAX_MAX_TOKENS).default(CONSTANTS.DEFAULT_MAX_TOKENS),
  context_window: z.number().int().max(CONSTANTS.MAX_CONTEXT_WINDOW).default(CONSTANTS.DEFAULT_CONTEXT_WINDOW),
  stream: z.boolean().default(false),
  system: z.string().optional(),
});

export const paginationSchema = z.object({
  limit: z.number().min(1).default(20),
  cursor: z.string().optional(),
});

export const createChatResponse = z.object({
  chatId: z.string(),
  title: z.string(),
  createdAt: z.string(),
});

export const listChatsItem = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string(),
  lastMessage: z.string().optional().nullable(),
});

export const listChatsResponse = z.object({
  items: z.array(listChatsItem),
  nextCursor: z.string().optional().nullable(),
});

export const deleteChatResponse = z.object({
  ok: z.boolean(),
});