import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockResponse } from '../shared/mockAgent.mjs';

function payload(instruction) {
  return {
    requestId: 'test-request',
    documentId: 'doc-test',
    instruction,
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
      title: '测试文档',
      paragraphs: ['我们想做的，不是一个悬浮在页面边缘的聊天框。'],
      documentRevision: 0,
    },
    options: { language: 'zh-CN', maxSources: 3 },
  };
}

test('续写指令返回 append_to_document 与两段内容', () => {
  const result = createMockResponse(payload('延续这一段，再写两段'));
  assert.equal(result.candidate.writeMode, 'append_to_document');
  assert.ok(result.candidate.content.includes('\n\n'));
  assert.equal(result.candidate.sources.length, 3);
  assert.equal(result.mock, true);
});

test('改写指令返回 replace_selection', () => {
  const result = createMockResponse(payload('改写得更专业、更有说服力'));
  assert.equal(result.candidate.writeMode, 'replace_selection');
  assert.ok(result.candidate.content.length > 20);
});

test('精简指令只保留短文本，并标记 Mock 来源', () => {
  const result = createMockResponse(payload('提炼成 60 字以内的核心观点'));
  assert.equal(result.candidate.writeMode, 'replace_selection');
  assert.ok(result.candidate.content.length < 120);
  assert.ok(result.candidate.sources.every((source) => source.mock === true));
  assert.ok(result.candidate.sources.every((source) => source.url.startsWith('https://www.zhihu.com/')));
});

test('requestId 原样透传，保证前后端可追踪', () => {
  const request = payload('补充一段有来源支撑的行业判断');
  request.requestId = 'trace-me-001';
  const result = createMockResponse(request);
  assert.equal(result.requestId, 'trace-me-001');
  assert.equal(result.candidate.writeMode, 'append_to_document');
});
