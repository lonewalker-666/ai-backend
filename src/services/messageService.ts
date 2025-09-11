import { prisma } from "../db/client.js";
import { aiClient } from "../ai/aiClient.js";
import { buildSystemPrompt } from "../ai/promptBuilder.js";
import { fitHistory, countTokens } from "../ai/tokenCounter.js";
import { outputSchema, OutputSchema } from "../schemas/output.js";
import { AppError, errorCodes } from "../utils/errors.js";
import { SSEStream } from "../utils/sse.js";

// --- Added: helper type for the combined usage shape
type CombinedUsage = OutputSchema["usage"] & {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export class MessageService {
  async askAI(params: {
    chatId: string;
    prompt: string;
    temperature: number;
    response_length: number;
    max_tokens: number;
    context_window: number;
    system?: string;
    stream?: boolean;
    sseStream?: SSEStream;
  }): Promise<
    OutputSchema & {
      usage: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
      };
    }
  > {
    const chat = await prisma.chat.findUnique({
      where: { id: params?.chatId || "" },
    });
    console.log(chat, "chat");  
    if (!chat) {
      throw new AppError(errorCodes.CHAT_NOT_FOUND, "Chat not found", 404);
    }
    // Get chat history
    const history = await prisma.message.findMany({
      where: { chatId: params.chatId },
      orderBy: { createdAt: "asc" },
      select: { role: true, content: true, rawText: true },
      take: 5,
    });

    // Create user message
    const userMessage = {
      role: "user" as const,
      content: params.prompt,
      rawText: params.prompt,
    };

    // Build message history with token limits
    const messages = [...history, userMessage];
    const fittedHistory = fitHistory(
      messages,
      params.context_window,
      params.max_tokens
    );

    // Build system prompt and AI messages
    const systemPrompt = buildSystemPrompt(params.system);
    const aiMessages = [
      { role: "system" as const, content: systemPrompt },
      // ...fittedHistory.map((msg) => ({
      //   role: msg.role as "user" | "assistant",
      //   content: msg.rawText,
      // })),
      userMessage
    ];
    console.log(aiMessages, "aiMessages");
    // Persist user message
    await prisma.message.create({
      data: {
        chatId: params.chatId,
        role: "user",
        content: JSON.stringify({ text: params.prompt }),
        rawText: params.prompt,
        tokensIn: countTokens(params.prompt),
        tokensOut: 0,
      },
    });

    try {
      let response: {
        content: string;
        usage: {
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens: number;
        };
      };

      if (params.stream && params.sseStream) {
        // Stream response
        response = await aiClient.chatStream({
          messages: aiMessages,
          temperature: params.temperature,
          max_tokens: params.max_tokens,
          onChunk: (chunk: unknown) => params.sseStream!.write("chunk", chunk),
        });
      } else {
        response = await aiClient.chat({
          messages: aiMessages,
          temperature: params.temperature,
          max_tokens: params.max_tokens,
        });
      }

      // Parse and validate response
      let parsedResponse: OutputSchema;
      try {
        const rawJson = JSON.parse(response.content);
        parsedResponse = outputSchema.parse(rawJson);
      } catch {
        // Retry once with correction prompt
        const correctionMessages = [
          ...aiMessages,
          { role: "assistant" as const, content: response.content },
          {
            role: "user" as const,
            content:
              "That response was not valid JSON. Please provide a valid JSON response that matches the Output Schema exactly.",
          },
        ];

        const retryResponse = await aiClient.chat({
          messages: correctionMessages,
          temperature: 0.1,
          max_tokens: params.max_tokens,
        });
        console.log(retryResponse, "retryResponse");
        try {
          console.log("Retrying JSON parse with correction prompt...");
          console.log(retryResponse.content, "retryResponse.content");
          const retryJson = JSON.parse(retryResponse.content);
          console.log(retryJson, "retryResponse");
          parsedResponse = outputSchema.parse(retryJson);
          console.log(parsedResponse, "parsedResponse");
        } catch {
          throw new AppError(
            errorCodes.INVALID_OUTPUT,
            "AI failed to produce valid JSON output"
          );
        }
      }

      // Update response with actual usage (snake_case kept inside parsedResponse per OutputSchema)
      parsedResponse.usage = {
        prompt_tokens: response.usage.prompt_tokens,
        completion_tokens: response.usage.completion_tokens,
        total_tokens: response.usage.total_tokens,
      };
      parsedResponse.meta.timestamp = new Date().toISOString();
      parsedResponse.meta.temperature = params.temperature;
      parsedResponse.meta.response_length = params.response_length;

      // Persist assistant message
      await prisma.message.create({
        data: {
          chatId: params.chatId,
          role: "assistant",
          content: JSON.stringify(parsedResponse),
          rawText: response.content,
          tokensIn: 0,
          tokensOut: response.usage.completion_tokens,
        },
      });

      // Update chat timestamp
      await prisma.chat.update({
        where: { id: params.chatId },
        data: { updatedAt: new Date() },
      });

      // --- Changed: return `usage` with BOTH snake_case and camelCase fields
      const combinedUsage: CombinedUsage = {
        prompt_tokens: response.usage.prompt_tokens,
        completion_tokens: response.usage.completion_tokens,
        total_tokens: response.usage.total_tokens,
        promptTokens: response.usage.prompt_tokens,
        completionTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens,
      };

      return {
        ...parsedResponse,
        usage: combinedUsage,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        errorCodes.AI_SERVICE_ERROR,
        `Failed to process AI request: ${error}`
      );
    }
  }
}

export const messageService = new MessageService();
