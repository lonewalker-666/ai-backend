import { FastifyInstance } from "fastify";
import { transformGptResponse } from "../ai/responseBuilder.js";

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get("/health", async () => {
    return { status: "ok" };
  });

  fastify.get("/ready", async () => {
    const raw = `Here is some code:
\`\`\`js
console.log("Hello, world!");
\`\`\`
And here is some text:
This is some text.
And here is some code:
\`\`\`python
print("Hello, world!")
\`\`\`
And here is some text:
This is some text.`;
    const response = await transformGptResponse(raw,{
      temperature: 0.7,
      prompt_tokens: 25,
      completion_tokens: 45
    });
    console.log(response, "response from transformGptResponse");
    return { status: "ok", response };
  });
}
