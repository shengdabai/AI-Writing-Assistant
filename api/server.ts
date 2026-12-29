import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './routes/auth.js';
import { contentRoutes } from './routes/content.js';
import { templateRoutes } from './routes/templates.js';
import { historyRoutes } from './routes/history.js';
import { userRoutes } from './routes/user.js';
import { billingRoutes } from './routes/billing.js';
import { createRateLimiter } from './middleware/rateLimit.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
];

export function resolveAllowedOrigins(envValue = process.env.ALLOWED_ORIGINS): string[] {
  if (!envValue || !envValue.trim()) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }
  return envValue
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');
}

export function createApp() {
  const app = express();
  const allowedOrigins = resolveAllowedOrigins();

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
  }

  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: true, limit: '256kb' }));

  const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 60),
    message: '认证请求过于频繁，请稍后再试',
  });

  const contentRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: Number(process.env.CONTENT_RATE_LIMIT_MAX || 30),
    message: '内容生成请求过于频繁，请稍后再试',
  });

  const billingRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: Number(process.env.BILLING_RATE_LIMIT_MAX || 30),
    message: '订阅请求过于频繁，请稍后再试',
  });

  // 健康检查端点
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'AI写作助手API',
      version: '1.2.0',
    });
  });

  // API路由
  app.use('/api/auth', authRateLimiter, authRoutes);
  app.use('/api/content', contentRateLimiter, contentRoutes);
  app.use('/api/templates', templateRoutes);
  app.use('/api/history', historyRoutes);
  app.use('/api/user', userRoutes);
  app.use('/api/billing', billingRateLimiter, billingRoutes);

  // 404处理
  app.use('*', (req, res) => {
    res.status(404).json({
      success: false,
      message: 'API端点未找到',
      path: req.originalUrl,
    });
  });

  // 全局错误处理
  app.use((err: { status?: number; type?: string; message?: string; stack?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err.type === 'entity.too.large' ? 413 : err.status || 500;
    const message =
      status === 413
        ? '请求体大小超过 256KB 上限'
        : err.message || '服务器内部错误';

    if (status >= 500) {
      console.error('服务器错误:', err);
    }

    res.status(status).json({
      success: false,
      message,
      ...(process.env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}),
    });
  });

  return app;
}

const app = createApp();
const PORT = process.env.PORT || 3001;

// 仅作为主入口直接运行时监听端口（在 Vercel 或测试导入时不抢占端口）
const isMainEntry =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntry && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`AI写作助手API服务器运行在端口 ${PORT}`);
    console.log(`健康检查: http://localhost:${PORT}/api/health`);
    console.log(`环境: ${process.env.NODE_ENV || 'development'}`);
  });
}

export { app };
export default app;
