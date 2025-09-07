import { encoding_for_model } from 'tiktoken';

const encoder = encoding_for_model('gpt-3.5-turbo'); // Approximation for gpt-oss:20b

export function countTokens(text: string): number {
  try {
    return encoder.encode(text).length;
  } catch (error) {
    // Fallback approximation: ~4 chars per token
    return Math.ceil(text.length / 4);
  }
}

export function countMessageTokens(messages: Array<{ role: string; content: string }>): number {
  return messages.reduce((total, msg) => {
    return total + countTokens(msg.content) + 4; // 4 tokens per message overhead
  }, 3); // 3 tokens for reply priming
}

export function fitHistory(
  messages: Array<{ role: string; content: string; rawText: string }>,
  contextWindow: number,
  maxTokens: number
): Array<{ role: string; content: string; rawText: string }> {
  const availableTokens = contextWindow - maxTokens;
  const result = [...messages];
  
  while (result.length > 1 && countMessageTokens(result) > availableTokens) {
    // Keep the last message and remove from the beginning
    result.shift();
  }
  
  return result;
}