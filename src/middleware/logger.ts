import { Elysia } from 'elysia';
import { logger } from '../utils/logger';

export const loggerMiddleware = new Elysia()
  .on('request', ({ request }) => {
    logger.info({
      method: request.method,
      url: request.url,
      msg: 'Incoming request',
    });
  })
  .on('response', ({ request, set }) => {
    logger.info({
      method: request.method,
      url: request.url,
      status: set.status,
      msg: 'Request completed',
    });
  })
  .on('error', ({ code, error, request }) => {
    logger.error({
      method: request.method,
      url: request.url,
      code,
      error: error.message,
      stack: error.stack,
      msg: 'Request failed',
    });
  });
