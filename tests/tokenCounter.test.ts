import { describe, it, expect } from 'vitest';
import { countTokens, fitHistory } from '../src/ai/tokenCounter.js';

describe('Token Counter', () => {
  describe('countTokens', () => {
    it('should count tokens for simple text', () => {
      const text = 'Hello world';
      const tokens = countTokens(text);
      expect(tokens).toBeGreaterThan(0);
      expect(tokens).toBeLessThan(10);
    });

    it('should handle empty string', () => {
      expect(countTokens('')).toBe(0);
    });
  });

  describe('fitHistory', () => {
    it('should fit messages within context window', () => {
      const messages = [
        { role: 'user', content: 'First message', rawText: 'First message' },
        { role: 'assistant', content: 'First response', rawText: 'First response' },
        { role: 'user', content: 'Second message', rawText: 'Second message' },
      ];

      const fitted = fitHistory(messages, 100, 20);
      expect(fitted.length).toBeLessThanOrEqual(messages.length);
      expect(fitted[fitted.length - 1].content).toBe('Second message'); // Last message preserved
    });

    it('should keep at least one message', () => {
      const messages = [
        { role: 'user', content: 'Very long message that exceeds the context window limit by a lot of tokens', rawText: 'Very long message that exceeds the context window limit by a lot of tokens' },
      ];

      const fitted = fitHistory(messages, 10, 5);
      expect(fitted.length).toBe(1);
    });
  });
});
