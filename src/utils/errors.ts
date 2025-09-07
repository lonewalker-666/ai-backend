export class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  CHAT_NOT_FOUND: 'CHAT_NOT_FOUND',
  INVALID_OUTPUT: 'INVALID_OUTPUT',
  AI_SERVICE_ERROR: 'AI_SERVICE_ERROR',
  TOKEN_LIMIT_EXCEEDED: 'TOKEN_LIMIT_EXCEEDED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;
