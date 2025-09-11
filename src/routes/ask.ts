import { FastifyInstance } from "fastify";
import { messageService } from "../services/messageService.js";
import { askRequestSchema } from "../schemas/io.js";
import { SSEStream } from "../utils/sse.js";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

type AskBody = z.infer<typeof askRequestSchema>;
type AskParams = { chatId: string };

// 👇 Inline schema, no $ref
const askBodyJson = zodToJsonSchema(askRequestSchema, {
  name: "AskRequest",
  $refStrategy: "none",
});

export async function askRoutes(fastify: FastifyInstance) {
  fastify.post<{
    Params: AskParams;
    Body: AskBody;
    Reply: unknown;
  }>(
    "/chats/:chatId/ask",
    {
      schema: {
        params: {
          type: "object",
          properties: { chatId: { type: "string" } },
          required: ["chatId"],
          additionalProperties: false,
        },
        body: askBodyJson as any,
        // You can add a simple response schema if you like, but it's optional.
      },
    },
    async (request, reply) => {
      const { chatId } = request.params;
      const params = request.body;
      console.log(chatId, params);
      if (params.stream) {
        const sseStream = new SSEStream(reply);
        try {
          const result = await messageService.askAI({
            ...params,
            chatId,
            sseStream,
          });
          sseStream.write("result", result);
          sseStream.end();
          return;
        } catch (error: any) {
          sseStream.write("error", {
            error: {
              code: error?.code ?? "UNKNOWN_ERROR",
              message: error?.message ?? "Unknown error",
            },
          });
          sseStream.end();
          return;
        }
      }

      return messageService.askAI({ ...params, chatId });
    }
  );
}

export default askRoutes;
