import OpenAI from 'openai';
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

export class AIClient {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: env.AI_API_KEY,
      baseURL: env.OLLAMA_BASE_URL,
    });
  }

  private getLastUser(messages: ChatMessage[]) {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i];
    }
    return null;
  }

  async chat(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
    stream?: boolean;
  }): Promise<ChatResponse> {
    try {
      // --- First attempt: no response_format (Ollama shim + many OSS models dislike it)
      console.log(params, 'params');
      const primary = await this.client.chat.completions.create({
        model: CONSTANTS.MODEL,
        messages: params.messages,
        temperature: params.temperature,
        max_tokens: params.max_tokens,
        // response_format: { type: 'json_object' }, // <-- remove
        stream: false,
      });

      console.log(primary, 'primary');

      let choice = primary.choices?.[0];
      let text = choice?.message?.content?.trim() ?? '';

      console.log(text, 'text');

      // --- Fallback: if empty, retry with a simplified prompt & last user only
      if (!text) {
        const lastUser = this.getLastUser(params.messages);
        const simplified = await this.client.chat.completions.create({
          model: CONSTANTS.MODEL,
          messages: [
            // { role: 'system', content: 'Respond with plain helpful text.' },
            ...(lastUser ? [lastUser] : []),
          ],
          temperature: params.temperature,
          max_tokens: params.max_tokens,
          stream: false,
        });
        console.log(simplified, 'simplified');
        choice = simplified.choices?.[0];
        text = choice?.message?.content?.trim() ?? '';
      }

      if (!text) {
        // surface a clean error that your controller can map to 502/Bad Gateway, not 400
        throw new AppError(errorCodes.AI_SERVICE_ERROR, 'Model returned empty content');
      }

      return {
        content: text,
        usage: {
          prompt_tokens: (primary.usage?.prompt_tokens ?? 0),
          completion_tokens: (primary.usage?.completion_tokens ?? 0),
          total_tokens: (primary.usage?.total_tokens ?? 0),
        },
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI service error: ${String(error)}`);
    }
  }

  async chatStream(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
    onChunk: (chunk: { deltaText?: string }) => void;
  }): Promise<ChatResponse> {
    try {
      // Don’t force JSON in streaming; accumulate text and let the caller validate/shape it.
      const stream = await this.client.chat.completions.create({
        model: CONSTANTS.MODEL,
        messages: params.messages,
        temperature: params.temperature,
        max_tokens: params.max_tokens,
        stream: true,
      });

      let content = '';
      let usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content ?? '';
        if (delta) {
          content += delta;
          params.onChunk({ deltaText: delta });
        }
        if (chunk.usage) {
          usage = {
            prompt_tokens: chunk.usage.prompt_tokens || 0,
            completion_tokens: chunk.usage.completion_tokens || 0,
            total_tokens: chunk.usage.total_tokens || 0,
          };
        }
      }

      if (!content.trim()) {
        // one quick retry with simplified prompt
        const lastUser = this.getLastUser(params.messages);
        const retry = await this.client.chat.completions.create({
          model: CONSTANTS.MODEL,
          messages: [
            // { role: 'system', content: 'Respond with plain helpful text.' },
            ...(lastUser ? [lastUser] : []),
          ],
          temperature: params.temperature,
          max_tokens: params.max_tokens,
          stream: true,
        });

        for await (const chunk of retry) {
          const delta = chunk.choices?.[0]?.delta?.content ?? '';
          if (delta) {
            content += delta;
            params.onChunk({ deltaText: delta });
          }
          if (chunk.usage) {
            usage = {
              prompt_tokens: chunk.usage.prompt_tokens || 0,
              completion_tokens: chunk.usage.completion_tokens || 0,
              total_tokens: chunk.usage.total_tokens || 0,
            };
          }
        }
      }

      if (!content.trim()) {
        throw new AppError(errorCodes.AI_SERVICE_ERROR, 'Model returned empty content (stream)');
      }

      return { content, usage };
    } catch (error) {
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI streaming error: ${String(error)}`);
    }
  }
}

export const aiClient = new AIClient();
