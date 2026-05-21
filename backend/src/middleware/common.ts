import { Request, Response, NextFunction } from 'express';

// Simple in-memory rate limiter to avoid heavy external dependencies like redis during testing
const ipRequestCounts = new Map<string, { count: number; resetTime: number }>();
const LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 100; // max 100 requests per minute per IP

export function rateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown-ip';
  const now = Date.now();

  const clientData = ipRequestCounts.get(ip);

  if (!clientData) {
    ipRequestCounts.set(ip, { count: 1, resetTime: now + LIMIT_WINDOW_MS });
    return next();
  }

  if (now > clientData.resetTime) {
    clientData.count = 1;
    clientData.resetTime = now + LIMIT_WINDOW_MS;
    return next();
  }

  clientData.count += 1;
  if (clientData.count > MAX_REQUESTS) {
    const retryAfter = Math.round((clientData.resetTime - now) / 1000);
    return res.status(429).json({
      error: `Too many requests. Please try again in ${retryAfter} seconds.`
    });
  }

  next();
}

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  console.error('❌ Server Error Catchall:', err);
  
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'An unexpected internal server error occurred.';

  res.status(status).json({
    error: message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
}
