import dotenv from 'dotenv';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createMockResponse } from '../shared/mockAgent.mjs';
import documentsRouter from './documents.js';

dotenv.config({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.API_PORT || 3001);
const AGENT_MODE = process.env.AGENT_MODE || 'mock';
const AGENT_SERVICE_URL = (process.env.AGENT_SERVICE_URL || 'http://127.0.0.1:3002').replace(
  /\/$/,
  '',
);
const AGENT_TIMEOUT_MS = Number(process.env.AGENT_TIMEOUT_MS || 15000);
const INTERNAL_TOKEN = process.env.AGENT_INTERNAL_TOKEN || 'dev-internal-token';
const ALLOWED_ORIGINS = (
  process.env.CORS_ORIGIN ||
  'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.set('trust proxy', 1);

/**
 * 同源静态资源也带 Origin（Vite 的 module/crossorigin 标签），
 * 因此必须同时放行「当前 host」；否则生产模式 3001 自身会 403。
 */
app.use((req, res, next) => {
  const origin = req.get('Origin');
  const selfOrigin = `${req.protocol}://${req.get('host')}`;
  if (origin && (origin === selfOrigin || ALLOWED_ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, X-Request-Id, X-Internal-Token',
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id, X-Agent-Mode');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
  }
  return next();
});
app.use(express.json({ limit: '512kb' }));

app.use((req, res, next) => {
  const requestId = req.get('X-Request-Id') || randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Agent-Mode', AGENT_MODE);
  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      console.log(
        `[bff] ${req.method} ${req.path} ${res.statusCode} ${Date.now() - startedAt}ms ${requestId}`,
      );
    }
  });
  next();
});

function apiError(res, status, code, message, details, retryable = false) {
  return res.status(status).json({
    error: { code, message, details, retryable },
  });
}

function validateAssistBody(body) {
  if (!body || typeof body !== 'object') return '请求体必须是 JSON 对象';
  if (typeof body.instruction !== 'string' || body.instruction.trim().length === 0) {
    return 'instruction 不能为空';
  }
  if (body.instruction.length > 300) return 'instruction 不能超过 300 字';
  if (!body.selection || typeof body.selection !== 'object') return 'selection 不能为空';
  if (typeof body.selection.text !== 'string' || body.selection.text.trim().length === 0) {
    return 'selection.text 不能为空';
  }
  if (body.selection.text.length > 5000) return 'selection.text 不能超过 5000 字';
  if (
    typeof body.selection.start !== 'number' ||
    typeof body.selection.end !== 'number' ||
    body.selection.start < 0 ||
    body.selection.end < body.selection.start
  ) {
    return 'selection 偏移量不合法';
  }
  if (!body.selection.fullParagraph || typeof body.selection.fullParagraph !== 'string') {
    return 'selection.fullParagraph 不能为空';
  }
  return null;
}

async function callRemoteAgent(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AGENT_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${AGENT_SERVICE_URL}/v1/zhihu/assist`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Internal-Token': INTERNAL_TOKEN,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const text = await upstream.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error('Agent 返回了非 JSON 内容');
    }

    if (!upstream.ok) {
      const message =
        data?.error?.message || `Agent 服务返回 HTTP ${upstream.status}`;
      const error = new Error(message);
      error.status = upstream.status;
      error.code = data?.error?.code || 'AGENT_UPSTREAM_ERROR';
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'zhiye-bff',
    port: PORT,
    agentMode: AGENT_MODE,
    agentServiceUrl: AGENT_MODE === 'remote' ? AGENT_SERVICE_URL : null,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.post('/api/zhihu-assist', async (req, res) => {
  const validationError = validateAssistBody(req.body);
  if (validationError) {
    return apiError(res, 400, 'INVALID_INPUT', validationError, null, false);
  }

  const payload = req.body;
  const instruction = payload.instruction.trim();

  if (instruction.includes('[fail]') || instruction.includes('触发失败')) {
    return apiError(
      res,
      503,
      'UPSTREAM_UNAVAILABLE',
      '知乎 Agent 暂时不可用，请稍后重试（这是演示用失败注入）。',
      'instruction 中包含了 [fail] 或「触发失败」',
      true,
    );
  }

  const startedAt = Date.now();

  try {
    let data;
    if (AGENT_MODE === 'remote') {
      data = await callRemoteAgent(payload);
    } else {
      const latency = 680 + Math.round(Math.random() * 420);
      await new Promise((resolve) => setTimeout(resolve, latency));
      data = createMockResponse(payload);
      data.latencyMs = Date.now() - startedAt;
      data.requestId = payload.requestId || req.requestId;
      data.provider = 'mock-zhihu-bff';
      data.warnings = [
        '当前为 BFF 内置 Mock，未调用真实知乎 Agent。',
        '来源指向知乎站内搜索入口，可在浏览器中打开核对。',
      ];
    }

    if (!data?.candidate?.content || !Array.isArray(data.candidate.sources)) {
      return apiError(
        res,
        502,
        'INVALID_AGENT_RESPONSE',
        'Agent 返回结构不符合约定：缺少 candidate.content 或 sources。',
        null,
        false,
      );
    }

    res.setHeader('X-Agent-Mode', AGENT_MODE);
    return res.json(data);
  } catch (error) {
    console.error('[bff] agent error:', error);
    const timedOut = error?.name === 'AbortError';
    return apiError(
      res,
      timedOut ? 504 : 502,
      timedOut ? 'AGENT_TIMEOUT' : 'AGENT_UPSTREAM_ERROR',
      timedOut
        ? 'Agent 服务响应超时，请检查 3002 端口或稍后重试。'
        : error?.message || 'Agent 服务调用失败',
      AGENT_MODE === 'remote' ? AGENT_SERVICE_URL : null,
      true,
    );
  }
});

app.get('/api/runtime', (_req, res) => {
  res.json({
    apiPort: PORT,
    agentMode: AGENT_MODE,
    agentServiceUrl: AGENT_SERVICE_URL,
    webPort: 5173,
    previewPort: 4173,
  });
});

app.use('/api/documents', documentsRouter);

app.use('/api', (req, res) => {
  return apiError(res, 404, 'NOT_FOUND', `接口不存在：${req.method} ${req.path}`, null, false);
});

const distDir = path.join(__dirname, '..', 'dist');
const distIndex = path.join(distDir, 'index.html');
if (existsSync(distIndex)) {
  app.use(express.static(distDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(distIndex);
    }
    return next();
  });
}

app.use((error, _req, res, _next) => {
  console.error('[bff] unhandled:', error);
  if (res.headersSent) return;
  if (error?.message?.startsWith('CORS blocked')) {
    return apiError(res, 403, 'CORS_BLOCKED', error.message, null, false);
  }
  return apiError(res, 500, 'INTERNAL_ERROR', 'BFF 内部错误', null, true);
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[bff] listening on http://127.0.0.1:${PORT} (mode=${AGENT_MODE})`);
  if (AGENT_MODE === 'remote') {
    console.log(`[bff] agent upstream: ${AGENT_SERVICE_URL}`);
  } else {
    console.log('[bff] using built-in deterministic Mock');
  }
});

function shutdown(signal) {
  console.log(`\n[bff] ${signal}, closing...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
