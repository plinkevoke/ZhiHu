import { createMockResponse } from '../../shared/mockAgent.mjs';
import type {
  AssistPayload,
  AssistResponse,
  AssistResult,
  HealthResponse,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const ALLOW_LOCAL_MOCK = import.meta.env.VITE_ALLOW_LOCAL_MOCK !== 'false';
const REQUEST_TIMEOUT_MS = 16_000;

export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;

  constructor(message: string, code = 'REQUEST_FAILED', status = 0, retryable = true) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    retryable?: boolean;
  };
}

async function readError(response: Response): Promise<ApiRequestError> {
  let body: ApiErrorBody = {};
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    // 非 JSON 错误体（静态托管 / 网关 HTML）统一转成可读错误。
  }
  const retryable = body.error?.retryable ?? response.status >= 500;
  return new ApiRequestError(
    body.error?.message ?? `服务暂时不可用（HTTP ${response.status}）`,
    body.error?.code ?? `HTTP_${response.status}`,
    response.status,
    retryable,
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function checkHealth(): Promise<HealthResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2_500);
  try {
    const response = await fetch(`${API_BASE}/api/health`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<HealthResponse>;
    return data.status === 'ok' ? (data as HealthResponse) : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function requestAssist(
  payload: AssistPayload,
  options: { allowNetwork: boolean },
): Promise<AssistResult> {
  if (options.allowNetwork) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${API_BASE}/api/zhihu-assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) throw await readError(response);

      const data = (await response.json()) as AssistResponse;
      if (!data?.candidate?.content || !Array.isArray(data.candidate.sources)) {
        throw new ApiRequestError(
          'Agent 返回格式不完整，请检查接口契约',
          'INVALID_RESPONSE',
          502,
          false,
        );
      }
      return { data, transport: 'api' };
    } catch (error) {
      if (error instanceof ApiRequestError) throw error;
      if (!ALLOW_LOCAL_MOCK) {
        throw new ApiRequestError(
          '无法连接 Agent 服务，请确认 BFF 已在 3001 端口启动',
          'NETWORK_ERROR',
          0,
          true,
        );
      }
      // 静态托管或后端未启动时，明确降级为浏览器 Mock，不静默伪装成真实接口。
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (!ALLOW_LOCAL_MOCK) {
    throw new ApiRequestError(
      '无法连接 Agent 服务，且本地 Mock 已关闭，请检查 BFF 是否启动',
      'NETWORK_ERROR',
      0,
      true,
    );
  }

  await delay(900);
  const local = createMockResponse(payload) as AssistResponse;
  return {
    data: {
      ...local,
      requestId: payload.requestId,
      latencyMs: 900,
    },
    transport: 'local',
  };
}

export function apiModeLabel(): string {
  return API_BASE ? '独立 API' : '同源 API';
}

export function canUseLocalMock(): boolean {
  return ALLOW_LOCAL_MOCK;
}
