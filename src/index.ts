// src/index.ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import { RateLimiterMemory } from 'rate-limiter-flexible';

import { env } from './config/env.js';
import { CONSTANTS } from './config/constants.js';
import { AppError } from './utils/errors.js';

// Routes
import { healthRoutes } from './routes/health.js';
import { chatRoutes } from './routes/chats.js';
import { askRoutes } from './routes/ask.js';

const fastify = Fastify({
  logger: {
    level: env.LOG_LEVEL,
    ...(env.NODE_ENV === 'development' && {
      transport: {
        target: 'pino-pretty',
        options: { colorize: true },
      },
    }),
  },
});

// ──────────────────────────────────────────────
// Rate limiting
const rateLimiter = new RateLimiterMemory({
  keyPrefix: 'rate_limit',
  points: CONSTANTS.RATE_LIMIT_POINTS,
  duration: CONSTANTS.RATE_LIMIT_DURATION,
});

// ──────────────────────────────────────────────
// Plugins
await fastify.register(helmet);
await fastify.register(cors, {
  origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
});


// Swagger (OpenAPI) configuration
// Alternative simpler approach
await fastify.register(swagger, {
  openapi: {
    openapi: '3.0.0',
    info: {
      title: 'Jarvis API',
      description: 'Production-ready backend for Jarvis app',
      version: '1.0.0',
    },
  },
  hideUntagged: true,
  // exposeRoute: true,
});

// Skip swagger-ui registration for now to test if the JSON endpoint works

// Swagger UI mounted at /documentation
await fastify.register(swaggerUI, {
  routePrefix: '/documentation',
  uiConfig: {
    docExpansion: 'full',
    deepLinking: false,
  },
  staticCSP: true,
});
// ──────────────────────────────────────────────
// Rate limiting middleware for API routes only
fastify.addHook('preHandler', async (request, reply) => {
  if (request.url.startsWith('/api/')) {
    try {
      await rateLimiter.consume(request.ip);
    } catch {
      reply.status(429).send({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests',
        },
      });
    }
  }
});

// ──────────────────────────────────────────────
// Error handler
fastify.setErrorHandler((error, request, reply) => {
  if (error instanceof AppError) {
    reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  // AJV validation errors
  // (Fastify v4 puts details on error.validation)
  if ((error as any).validation) {
    reply.status(400).send({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: (error as any).validation,
      },
    });
    return;
  }

  // Fallback
  fastify.log.error(error);
  reply.status(500).send({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
});

// ──────────────────────────────────────────────
// Routes
await fastify.register(healthRoutes);
await fastify.register(chatRoutes, { prefix: '/api' });
await fastify.register(askRoutes, { prefix: '/api' });

// ──────────────────────────────────────────────
// Start server (skipped during tests)
const start = async () => {
  try {
    await fastify.listen({ port: env.PORT, host: '127.0.0.1' });
    fastify.log.info(`Server listening on port ${env.PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

if (env.NODE_ENV !== 'test') {
  start();
}

export { fastify };
