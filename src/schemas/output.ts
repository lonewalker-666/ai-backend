import { z } from 'zod';

export const blockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    content: z.string(),
  }),
  z.object({
    type: z.literal('table'),
    columns: z.array(z.string()),
    rows: z.array(z.array(z.string())),
    caption: z.string().optional(),
  }),
  z.object({
    type: z.literal('code'),
    language: z.string(),
    filename: z.string(),
    code: z.string(),
  }),
]);

export const citationSchema = z.object({
  label: z.string().optional(),
  url: z.string().url(),
});

export const outputSchema = z.object({
  meta: z.object({
    model: z.string(),
    temperature: z.number(),
    response_length: z.number(),
    timestamp: z.string(),
    title_suggestion: z.string(),
  }),
  blocks: z.array(blockSchema),
  citations: z.array(citationSchema).default([]),
  usage: z.object({
    prompt_tokens: z.number(),
    completion_tokens: z.number(),
    total_tokens: z.number(),
  }),
});

export type OutputSchema = z.infer<typeof outputSchema>;
