import { env } from "process";

export const CONSTANTS = {
  MODEL: env.OLLAMA_MODEL || "gpt-oss:20b",

  // Prompt & context
  MAX_PROMPT_LENGTH: 2048,   // reduced from 8000
  MAX_CONTEXT_WINDOW: 4096,  // reduced from 8192
  DEFAULT_CONTEXT_WINDOW: 4096,

  // Temperature
  MIN_TEMPERATURE: 0,
  MAX_TEMPERATURE: 1,
  DEFAULT_TEMPERATURE: 0.2,

  // Response length
  MIN_RESPONSE_LENGTH: 32,   // slightly lowered
  MAX_RESPONSE_LENGTH: 1024, // reduced from 4096
  DEFAULT_RESPONSE_LENGTH: 256,

  // Token limits
  MIN_MAX_TOKENS: 128,       // reduced from 256
  MAX_MAX_TOKENS: 512,       // reduced from 2048
  DEFAULT_MAX_TOKENS: 256,

  // Rate limiting
  RATE_LIMIT_POINTS: 100,
  RATE_LIMIT_DURATION: 3600, // 1 hour
} as const;
