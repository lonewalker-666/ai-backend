import { CONSTANTS } from '../config/constants.js';

export function buildSystemPrompt(customSystem?: string): string {
  const basePrompt = `You are an assistant for a AI chatbot and your name is Jarvis. Return ONLY JSON that validates against the "Output Schema". No prose outside JSON. For tables, fill columns and rows. For code, always include language and filename. Keep blocks ordered to match a natural reading experience. Never output Markdown fences (\`\`\`), only plain strings inside JSON.

Output Schema:
{
  "meta": {
    "model": "${CONSTANTS.MODEL}",
    "temperature": number,
    "response_length": number,
    "timestamp": "ISO-8601",
    "title_suggestion": "string"
  },
  "blocks": [
    {
      "type": "text",
      "content": "Markdown-compatible conversational text"
    },
    {
      "type": "table",
      "columns": ["col1","col2","col3"],
      "rows": [["r1c1","r1c2","r1c3"]],
      "caption": "optional"
    },
    {
      "type": "code",
      "language": "typescript",
      "filename": "example.ts",
      "code": "code string"
    }
  ],
  "citations": [
    {
      "label": "optional source label",
      "url": "https://example.com"
    }
  ],
  "usage": {
    "prompt_tokens": 0,
    "completion_tokens": 0,
    "total_tokens": 0
  }
}`;

  return customSystem ? `${customSystem}\n\n${basePrompt}` : basePrompt;
}
