import { env } from '../config/env.js';
import { CONSTANTS } from '../config/constants.js';
import { AppError, errorCodes } from '../utils/errors.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  content: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

type StreamChunk = { deltaText?: string };

export class AIClient {
  private baseURL: string;

  constructor() {
    this.baseURL = env.OLLAMA_BASE_URL || 'http://localhost:11434/v1';
  }

  async chat(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
  }): Promise<ChatResponse> {
    try {
      const res = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: CONSTANTS.MODEL,
          messages: params.messages,
          temperature: params.temperature,
          max_tokens: params.max_tokens,
        }),
      });

      if (!res.ok) {
        throw new AppError(errorCodes.AI_SERVICE_ERROR, `HTTP error: ${res.status}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content ?? '';
      if (!content) {
        throw new AppError(errorCodes.AI_SERVICE_ERROR, 'No response from AI service');
      }

      const u = data.usage || {};
      return {
        content,
        usage: {
          prompt_tokens: u.prompt_tokens ?? 0,
          completion_tokens: u.completion_tokens ?? 0,
          total_tokens: u.total_tokens ?? 0,
        },
      };
    } catch (err) {
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI service error: ${err}`);
    }
  }

  /**
   * Streaming chat that supports SSE ("data:" lines with [DONE]) and NDJSON.
   * Works in Node 18+ where global fetch is available.
   */
  async chatStream(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
    onChunk: (chunk: StreamChunk) => void;
    signal?: AbortSignal; // optional cancel support
  }): Promise<ChatResponse> {
    const body = {
      model: CONSTANTS.MODEL,
      messages: params.messages,
      temperature: params.temperature,
      max_tokens: params.max_tokens,
      stream: true,
    };

    const res = await fetch(`${this.baseURL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: params.signal,
    });

    if (!res.ok || !res.body) {
      throw new AppError(
        errorCodes.AI_SERVICE_ERROR,
        `Stream HTTP error: ${res.status}`
      );
    }

    // --- Stream readers ---
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    let usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

    const flushSSELine = (line: string) => {
      // Expect lines like "data: {json}" or "data: [DONE]"
      if (!line.startsWith('data:')) return;
      const data = line.slice('data:'.length).trim();
      if (!data || data === '[DONE]') return;

      try {
        const json = JSON.parse(data);
        // OpenAI-style delta
        const delta =
          json.choices?.[0]?.delta?.content ??
          json.choices?.[0]?.message?.content ?? // some servers send full message each time
          '';

        if (delta) {
          content += delta;
          params.onChunk({ deltaText: delta });
        }

        if (json.usage) {
          usage = {
            prompt_tokens: json.usage.prompt_tokens ?? usage.prompt_tokens,
            completion_tokens: json.usage.completion_tokens ?? usage.completion_tokens,
            total_tokens: json.usage.total_tokens ?? usage.total_tokens,
          };
        }
      } catch {
        // ignore malformed sse data line
      }
    };

    const flushNDJSONLine = (line: string) => {
      // Some local servers stream raw JSON lines (no "data:")
      try {
        const json = JSON.parse(line);
        const delta =
          json.choices?.[0]?.delta?.content ??
          json.choices?.[0]?.message?.content ??
          json.message?.content ?? // Ollama-style adapters sometimes use "message"
          '';

        if (delta) {
          content += delta;
          params.onChunk({ deltaText: delta });
        }

        if (json.usage) {
          usage = {
            prompt_tokens: json.usage.prompt_tokens ?? usage.prompt_tokens,
            completion_tokens: json.usage.completion_tokens ?? usage.completion_tokens,
            total_tokens: json.usage.total_tokens ?? usage.total_tokens,
          };
        }
      } catch {
        // ignore non-JSON lines
      }
    };

    // Heuristic: if we see "data:" we treat as SSE; otherwise try NDJSON per line.
    const processBuffer = () => {
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newlineIndex).trimEnd();
        buffer = buffer.slice(newlineIndex + 1);
        if (!line.trim()) continue;

        if (line.startsWith('data:')) {
          flushSSELine(line);
        } else {
          flushNDJSONLine(line);
        }
      }
    };

    try {
      // Read loop
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        processBuffer();
      }

      // Drain remainder
      buffer += decoder.decode();
      processBuffer();

      return { content, usage };
    } catch (err) {
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI streaming error: ${err}`);
    }
  }
}


 {/*sample Usage for Later*/}

// const client = new AIClient();

// const { content } = await client.chatStream({
//   messages: [
//     { role: 'system', content: 'You are concise.' },
//     { role: 'user', content: 'Summarize: streaming with local LLMs.' },
//   ],
//   temperature: 0.7,
//   max_tokens: 512,
//   onChunk: ({ deltaText }) => {
//     if (deltaText) process.stdout.write(deltaText); // live output
//   },
// });
