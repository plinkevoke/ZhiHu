/**
 * 端到端冒烟测试：默认打 BFF 3001。
 * 用法：npm run smoke
 * 自定义：
 *   SMOKE_BASE_URL=http://127.0.0.1:3003 npm run smoke
 *   SMOKE_EXPECT_MOCK=false npm run smoke   # 接真实 Agent 后校验 mock=false
 */

const baseUrl = (process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function buildBody(overrides = {}) {
  return {
    requestId: `smoke-${Date.now()}`,
    documentId: 'smoke-doc',
    instruction: '延续这一段，再写两段',
    selection: {
      paragraphId: 'p-1',
      paragraphIndex: 0,
      text: '我们想做的，不是一个悬浮在页面边缘的聊天框。',
      start: 0,
      end: 23,
      fullParagraph: '我们想做的，不是一个悬浮在页面边缘的聊天框。',
      isFullParagraph: true,
    },
    context: {
      title: '冒烟测试',
      paragraphs: ['我们想做的，不是一个悬浮在页面边缘的聊天框。'],
      documentRevision: 0,
    },
    options: { language: 'zh-CN', maxSources: 3 },
    ...overrides,
  };
}

async function post(body) {
  const response = await fetch(`${baseUrl}/api/zhihu-assist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  return { response, data };
}

console.log(`\n[smoke] target: ${baseUrl}\n`);

const health = await fetch(`${baseUrl}/api/health`);
const healthData = await health.json();
check('GET /api/health 200', health.status === 200, `status=${health.status}`);
check('health.status === ok', healthData.status === 'ok');
check('health.agentMode 存在', typeof healthData.agentMode === 'string');
console.log(`  · agentMode=${healthData.agentMode} port=${healthData.port}`);

const append = await post(buildBody());
check('POST /api/zhihu-assist 200', append.response.status === 200, `status=${append.response.status}`);
check(
  'writeMode=append_to_document',
  append.data.candidate?.writeMode === 'append_to_document',
  append.data.candidate?.writeMode,
);
check('candidate.content 非空', Boolean(append.data.candidate?.content));
const sourceCount = append.data.candidate?.sources?.length ?? 0;
check('sources >= 1', sourceCount >= 1, `count=${sourceCount}`);
check(
  'source.url 可点击',
  append.data.candidate?.sources?.every((source) => /^https?:\/\//.test(source.url)) === true,
);
check('requestId 原样返回', Boolean(append.data.requestId));
check('mock 字段为 boolean', typeof append.data.mock === 'boolean');
const expectedMock = process.env.SMOKE_EXPECT_MOCK;
if (expectedMock === 'true' || expectedMock === 'false') {
  check(`mock=${expectedMock}`, append.data.mock === (expectedMock === 'true'));
}
console.log(`  · mock=${append.data.mock} sources=${sourceCount}`);

const invalid = await post(buildBody({ instruction: '   ' }));
check('空指令返回 400', invalid.response.status === 400, `status=${invalid.response.status}`);
check('错误体包含 code', Boolean(invalid.data.error?.code));

const failure = await post(buildBody({ instruction: '触发失败' }));
check('失败注入返回 503', failure.response.status === 503, `status=${failure.response.status}`);
check('失败可重试', failure.data.error?.retryable === true);

console.log(`\n[smoke] ${passed} passed, ${failed} failed\n`);
process.exitCode = failed === 0 ? 0 : 1;
// 让 undici 的连接池自然释放，避免 Windows 上 process.exit 与 keep-alive 句柄竞争。
await new Promise((resolve) => setTimeout(resolve, 150));
