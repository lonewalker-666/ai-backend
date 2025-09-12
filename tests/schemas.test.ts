import { describe, it, expect } from "vitest";
import { outputSchema, blockSchema } from "../src/schemas/output.js";
import { askRequestSchema } from "../src/schemas/io.js";
import { transformGptResponse } from "../src/ai/responseBuilder.js";

describe("Schema Validation", () => {
  describe("outputSchema", () => {
    it("should validate correct output structure", () => {
      const validOutput = {
        meta: {
          model: "gpt-oss:20b",
          temperature: 0.2,
          response_length: 256,
          timestamp: "2024-01-01T00:00:00.000Z",
          title_suggestion: "Test Chat",
        },
        blocks: [
          {
            type: "text",
            content: "This is a test response",
          },
        ],
        citations: [],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 20,
          total_tokens: 30,
        },
      };

      expect(() => outputSchema.parse(validOutput)).not.toThrow();
    });

    it("should validate table block", () => {
      const tableBlock = {
        type: "table",
        columns: ["Name", "Age", "City"],
        rows: [
          ["John", "25", "NYC"],
          ["Jane", "30", "LA"],
        ],
        caption: "User data",
      };

      expect(() => blockSchema.parse(tableBlock)).not.toThrow();
    });

    it("should validate code block", () => {
      const codeBlock = {
        type: "code",
        language: "typescript",
        filename: "example.ts",
        code: 'const hello = "world";',
      };

      expect(() => blockSchema.parse(codeBlock)).not.toThrow();
    });

    it("should validate transformGptResponse", () => {
      const response = `Here is some code:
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
      const result = transformGptResponse(response, {
        temperature: 0,
        prompt_tokens: 0,
        completion_tokens: 0,
      });
      expect(() => outputSchema.parse(result)).not.toThrow();
    });
  });

  describe("askRequestSchema", () => {
    it("should validate correct ask request", () => {
      const validRequest = {
        prompt: "What is TypeScript?",
        temperature: 0.7,
        response_length: 256,
        max_tokens: 512,
        context_window: 4096,
        stream: false,
      };

      expect(() => askRequestSchema.parse(validRequest)).not.toThrow();
    });

    it("should apply defaults for missing fields", () => {
      const minimalRequest = { prompt: "Hello" };
      const parsed = askRequestSchema.parse(minimalRequest);

      expect(parsed.temperature).toBe(0.2);
      expect(parsed.response_length).toBe(256);
      expect(parsed.max_tokens).toBe(512);
      expect(parsed.stream).toBe(false);
    });

    it("should reject invalid temperature", () => {
      const invalidRequest = { prompt: "Hello", temperature: 2.0 };
      expect(() => askRequestSchema.parse(invalidRequest)).toThrow();
    });
  });
});
