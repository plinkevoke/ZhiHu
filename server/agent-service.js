import dotenv from 'dotenv';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { createMockResponse } from '../shared/mockAgent.mjs';

dotenv.config({ quiet: true });

const app = express();
const PORT = Number(process.env.AGENT_PORT || 3002);
const HOST = process.env.AGENT_HOST || '127.0.0.1';
const INTERNAL_TOKEN = process.env.AGENT_INTERNAL_TOKEN || 'dev-internal-token';

app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

app.use((req, res, next) => {
  req.requestId = req.get('X-Request-Id') || randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
});

function requireInternalToken(req, res, next) {
  // 演示默认允许本机；接入真实能力后建议强制校验 BFF 的内部 token。
  const token = req.get('X-Internal-Token');
  if (INTERNAL_TOKEN && token !== INTERNAL_TOKEN) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: '缺少或错误的内部服务 token',
        retryable: false,
      },
    });
  }
  return next();
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'zhihu-agent-mock',
    port: PORT,
    provider: 'mock-zhihu',
    timestamp: new Date().toISOString(),
  });
});

app.post('/v1/zhihu/assist', requireInternalToken, async (req, res) => {
  const { instruction, selection } = req.body || {};
  if (!instruction || !selection?.text) {
    return res.status(400).json({
      error: {
        code: 'INVALID_INPUT',
        message: 'instruction 与 selection.text 不能为空',
        retryable: false,
      },
    });
  }
  if (String(instruction).length > 300) {
    return res.status(400).json({
      error: {
        code: 'INSTRUCTION_TOO_LONG',
        message: 'instruction 不能超过 300 字',
        retryable: false,
      },
    });
  }
  if (String(instruction).includes('[fail]') || String(instruction).includes('触发失败')) {
    return res.status(503).json({
      error: {
        code: 'AGENT_UNAVAILABLE',
        message: '演示用失败注入：Agent 暂时不可用',
        retryable: true,
      },
    });
  }

  const latency = 520 + Math.round(Math.random() * 480);
  await new Promise((resolve) => setTimeout(resolve, latency));

  const data = createMockResponse({
    ...req.body,
    requestId: req.body?.requestId || req.requestId,
  });
  data.requestId = req.body?.requestId || req.requestId;
  data.latencyMs = latency;
  data.provider = 'mock-zhihu-agent';
  data.warnings = [
    'Agent 服务仍为 Mock；接口结构已按真实实现预留。',
    '接入真实知乎能力时，只需替换本服务的 candidate 生成逻辑。',
  ];
  return res.json(data);
});

app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Agent 接口不存在', retryable: false },
  });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[agent] listening on http://${HOST}:${PORT}`);
  console.log('[agent] POST /v1/zhihu/assist (internal only, X-Internal-Token)');
});

function shutdown(signal) {
  console.log(`\n[agent] ${signal}, closing...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
