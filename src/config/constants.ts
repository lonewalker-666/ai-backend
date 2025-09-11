import { env } from "process";

export const CONSTANTS = {
  // Model
  // No OLLAMA_MODEL found in the env dump; the log shows architecture "gptoss" with ~12–13 GiB total.
  // Keep a sensible default matching that family.
  MODEL: env.OLLAMA_MODEL || "gpt-oss:20b",

  // Prompt & context (from OLLAMA_CONTEXT_LENGTH=4096 and KV size 4096)
  MAX_PROMPT_LENGTH: 3584,     // leave headroom for output within a 4096 window
  MAX_CONTEXT_WINDOW: 4096,    // matches OLLAMA_CONTEXT_LENGTH
  DEFAULT_CONTEXT_WINDOW: 4096,

  // Temperature (not set by Ollama env; keep your chosen defaults)
  MIN_TEMPERATURE: 0,
  MAX_TEMPERATURE: 1,
  DEFAULT_TEMPERATURE: 0.2,

  // Response length (keep sane caps inside the 4k window)
  MIN_RESPONSE_LENGTH: 32,
  MAX_RESPONSE_LENGTH: 1536,   // prompt(≤3584) + response(≤1536) ≤ 4096
  DEFAULT_RESPONSE_LENGTH: 256,

  // Token limits (respect 4k total; batch/queue in log were 512)
  MIN_MAX_TOKENS: 128,
  MAX_MAX_TOKENS: 2048,        // upper bound if prompt is small; still under 4k total
  DEFAULT_MAX_TOKENS: 512,     // aligns with BatchSize and is safe for 12 GB VRAM

  // Rate limiting (Ollama MAX_QUEUE=512; map to app-level allowance)
  RATE_LIMIT_POINTS: 512,
  RATE_LIMIT_DURATION: 3600,   // 1 hour
} as const;
