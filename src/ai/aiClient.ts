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

  async chat(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
    stream?: boolean;
  }): Promise<ChatResponse> {
    try {
      const response = await this.client.chat.completions.create({
        model: CONSTANTS.MODEL,
        messages: params.messages,
        temperature: params.temperature,
        max_tokens: params.max_tokens,
        response_format: { type: 'json_object' },
      });

      const choice = response.choices[0];
      if (!choice?.message?.content) {
        throw new AppError(errorCodes.AI_SERVICE_ERROR, 'No response from AI service');
      }

      return {
        content: choice.message.content,
        usage: {
          prompt_tokens: response.usage?.prompt_tokens || 0,
          completion_tokens: response.usage?.completion_tokens || 0,
          total_tokens: response.usage?.total_tokens || 0,
        },
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI service error: ${error}`);
    }
  }

  async chatStream(params: {
    messages: ChatMessage[];
    temperature: number;
    max_tokens: number;
    onChunk: (chunk: { deltaText?: string }) => void;
  }): Promise<ChatResponse> {
    try {
      const stream = await this.client.chat.completions.create({
        model: CONSTANTS.MODEL,
        messages: params.messages,
        temperature: params.temperature,
        max_tokens: params.max_tokens,
        response_format: { type: 'json_object' },
        stream: true,
      });

      let content = '';
      let usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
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

      return { content, usage };
    } catch (error) {
      throw new AppError(errorCodes.AI_SERVICE_ERROR, `AI streaming error: ${error}`);
    }
  }
}

export const aiClient = new AIClient();