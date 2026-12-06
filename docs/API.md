# 前后端联调接口契约

版本：`v1-demo`  
Base URL（开发）：`http://127.0.0.1:3001`  
浏览器前缀：`/api`（Vite 在 5173 上代理到 3001）  
上游 Agent：`http://127.0.0.1:3002/v1/zhihu/assist`（内网）

## 0. 约定

- 所有请求 / 响应均为 `application/json; charset=utf-8`。
- 成功响应直接返回业务对象；失败统一为：

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "给人看的错误说明",
    "details": null,
    "retryable": false
  }
}
```

- 每个响应带 `X-Request-Id`；BFF 另有 `X-Agent-Mode: mock | remote`。
- **Mock 必须显式标注**：`mock: true`，`warnings[]` 写明未调用真实知乎 Agent。
- 时间使用 ISO 8601；`writeMode` 只有两个枚举值。

## 1. 健康检查

`GET /api/health`

```json
{
  "status": "ok",
  "service": "zhiye-bff",
  "port": 3001,
  "agentMode": "mock",
  "agentServiceUrl": null,
  "timestamp": "2026-12-06T03:00:00.000Z",
  "uptimeSeconds": 42
}
```

前端用它在右上角显示「Mock BFF · 3001 / Agent 在线 / 本地演示」。检测失败不阻塞页面，自动改用浏览器 Mock。

## 2. 生成候选内容（核心接口）

`POST /api/zhihu-assist`

### 2.1 Request

```json
{
  "requestId": "5d1e2c0a-8b6d-4b03-8f62-3fcd3e0f1a11",
  "documentId": "doc-product-note",
  "instruction": "补充一段有来源支撑的行业判断",
  "selection": {
    "paragraphId": "p-2",
    "paragraphIndex": 1,
    "text": "我们想做的，不是一个悬浮在页面边缘的聊天框……",
    "start": 0,
    "end": 57,
    "fullParagraph": "我们想做的，不是一个悬浮在页面边缘的聊天框……",
    "isFullParagraph": true
  },
  "context": {
    "title": "让知识写进文档：AI 协同编辑的下一个入口",
    "paragraphs": ["第一段正文", "第二段正文"],
    "documentRevision": 3
  },
  "options": {
    "language": "zh-CN",
    "maxSources": 3
  }
}
```

| 字段 | 类型 | 必填 | 约束 | 说明 |
| --- | --- | --- | --- | --- |
| `requestId` | string | 否 | UUID | 建议前端生成；缺省由 BFF 生成 |
| `documentId` | string | 是 | ≤ 100 | 文档 ID |
| `instruction` | string | 是 | 1–300 字 | 用户的自然语言指令；纯空白拒绝 |
| `selection.text` | string | 是 | 1–5000 字 | 实际选中的文字；**空选区不提交** |
| `selection.start/end` | number | 是 | `0 ≤ start ≤ end` | 相对**整段**的字符偏移 |
| `selection.fullParagraph` | string | 是 | — | 选段所在整段原文，用于精准写回 |
| `selection.isFullParagraph` | boolean | 是 | — | 整段 / 局部 |
| `context.paragraphs` | string[] | 否 | — | 全文上下文，供真实 Agent 理解语气 |
| `context.documentRevision` | number | 否 | — | 正文版本号，用于判断选区是否过期 |
| `options.maxSources` | number | 否 | 1–8 | 默认 3 |

### 2.2 Response `200`

```json
{
  "requestId": "5d1e2c0a-8b6d-4b03-8f62-3fcd3e0f1a11",
  "mock": true,
  "provider": "mock-zhihu-bff",
  "model": "zhihu-mock-v1",
  "createdAt": "2026-12-06T03:00:01.000Z",
  "latencyMs": 842,
  "candidate": {
    "content": "从行业演进看，写作工具正在经历三次迁移……\n\n公开研究对知识工作者时间分配的具体比例口径不一……",
    "writeMode": "append_to_document",
    "rationale": "补充了行业演进的判断与信息来源，并为关键事实保留了核对入口。",
    "sources": [
      {
        "id": "src_data_1",
        "title": "知乎话题：知识工作的时间都花在哪里？",
        "url": "https://www.zhihu.com/search?type=content&q=知识工作者%20时间%20信息搜索%20研究",
        "site": "知乎",
        "author": "知乎站内讨论聚合",
        "excerpt": "演示摘要：公开研究对具体比例口径不一，但……",
        "kind": "zhihu_search",
        "mock": true
      }
    ]
  },
  "usage": {
    "promptTokens": 168,
    "completionTokens": 180
  },
  "warnings": [
    "当前为 BFF 内置 Mock，未调用真实知乎 Agent。",
    "来源指向知乎站内搜索入口，可在浏览器中打开核对。"
  ]
}
```

### 2.3 `writeMode` 语义（前后端必须一致）

| 值 | 前端行为 | 流程图文案 |
| --- | --- | --- |
| `replace_selection` | 若整段选中，替换整段；若局部选中，只替换 `[start, end)` 区间 | 改写 → 替换选中段落 |
| `append_to_document` | 在文档末尾追加一个或多个段落 | 续写 → 追加到正文 |

> 前端不会根据指令再次“猜测”模式，**以服务端返回的 `writeMode` 为准**。候选内容按空行拆分为段落。

### 2.4 错误码

| HTTP | code | 场景 | `retryable` | 前端表现 |
| --- | --- | --- | --- | --- |
| 400 | `INVALID_INPUT` | 指令 / 选区为空、偏移非法 | false | 错误卡片，提示修改后重试 |
| 400 | `INSTRUCTION_TOO_LONG` | 指令超长 | false | 错误卡片 |
| 401 | `UNAUTHORIZED` | 上游内部 token 错误 | false | BFF 返回 502，前端错误卡片 |
| 502 | `AGENT_UPSTREAM_ERROR` | Agent 报错 | true | 错误卡片 + 重新尝试 |
| 502 | `INVALID_AGENT_RESPONSE` | 缺少 `candidate.content` / `sources` | false | 契约错误，需后端修复 |
| 503 | `UPSTREAM_UNAVAILABLE` | 演示失败注入 / Agent 不可用 | true | 错误卡片 + 重新尝试 |
| 504 | `AGENT_TIMEOUT` | 上游超时 | true | 错误卡片 + 重新尝试 |
| 0 | `NETWORK_ERROR` | 浏览器无法连接 BFF | true | 默认回退本地 Mock；关闭回退时显示错误 |

### 2.5 失败注入（用于验收加载/失败态）

在指令中加入 `[fail]` 或「触发失败」，BFF 将返回：

```json
{
  "error": {
    "code": "UPSTREAM_UNAVAILABLE",
    "message": "知乎 Agent 暂时不可用，请稍后重试（这是演示用失败注入）。",
    "details": "instruction 中包含了 [fail] 或「触发失败」",
    "retryable": true
  }
}
```

### 2.6 curl 验证

```bash
curl -s http://127.0.0.1:3001/api/zhihu-assist \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "curl-001",
    "documentId": "doc-product-note",
    "instruction": "延续这一段，再写两段",
    "selection": {
      "paragraphId": "p-2",
      "paragraphIndex": 1,
      "text": "我们想做的，不是一个悬浮在页面边缘的聊天框。",
      "start": 0,
      "end": 23,
      "fullParagraph": "我们想做的，不是一个悬浮在页面边缘的聊天框。",
      "isFullParagraph": true
    },
    "context": { "title": "测试", "paragraphs": ["..."], "documentRevision": 0 },
    "options": { "language": "zh-CN", "maxSources": 3 }
  }'
```

## 3. 运行时信息

`GET /api/runtime`

```json
{
  "apiPort": 3001,
  "agentMode": "mock",
  "agentServiceUrl": "http://127.0.0.1:3002",
  "webPort": 5173,
  "previewPort": 4173
}
```

## 4. Agent 内部接口（Weslie）

`POST http://127.0.0.1:3002/v1/zhihu/assist`  
Header：`X-Internal-Token: <AGENT_INTERNAL_TOKEN>`

请求体与 `POST /api/zhihu-assist` 相同。响应体沿用 `AssistResponse`。真实实现只需要：

1. 用 `selection` + `context` 构造知乎搜索 / 直答 / Agent 调用；
2. 返回 `candidate.content`、`candidate.writeMode`、`candidate.sources[]`；
3. 保留 `mock: false`，并在 `sources[]` 中给出**具体可打开的知乎链接**；
4. 如模型判断是续写，返回 `append_to_document`；否则返回 `replace_selection`。

Weslie 不需要改 BFF：把 BFF `.env` 改为：

```dotenv
AGENT_MODE=remote
AGENT_SERVICE_URL=http://127.0.0.1:3002
AGENT_INTERNAL_TOKEN=dev-internal-token
```

即可完成「5173 → 3001 → 3002」联调。

## 5. 文档与导出接口（crysis 预留，Demo 未实现）

当前前端使用 `src/services/documentService.ts` 的 localStorage 实现。后续接入后端时保持 UI 不变，替换该适配器即可。

| 方法 | 路径 | 作用 | 备注 |
| --- | --- | --- | --- |
| `POST` | `/api/documents` | 新建 / 保存文档 | 返回 `{ id, updatedAt }` |
| `GET` | `/api/documents/:id` | 读取文档 | 返回 `DocumentModel` |
| `PUT` | `/api/documents/:id` | 全量更新标题 / 段落 | 需要 `updatedAt` 做乐观锁 |
| `POST` | `/api/documents/:id/export` | 服务端生成 PDF | 当前 Demo 走浏览器打印，接口保留 |

`DocumentModel`：

```json
{
  "id": "doc-product-note",
  "title": "让知识写进文档",
  "kicker": "PRODUCT NOTE · 01",
  "createdAt": "2026-12-06T02:00:00.000Z",
  "updatedAt": "2026-12-06T03:00:00.000Z",
  "paragraphs": [{ "id": "p-1", "text": "正文……" }]
}
```

PDF 现阶段流程：`window.print()` → 浏览器打印预览 → 用户选择「另存为 PDF」。打印样式只保留正文、标题与页脚，不输出侧栏、AI 面板和选区框。

## 6. 前端已落实的保护

- 空指令 / 空选区 / 空文档：生成按钮禁用，不发起请求。
- 正文变化：当前选区标记为 stale，按钮禁用并要求重选。
- 请求失败：错误卡片 + `retryable` 时显示「重新尝试」。
- 未确认不写入：候选只存在于 `candidate` 状态；确认后才修改 `paragraphs`。
- 确认后：记录快照，可撤销一次；自动保存到 localStorage。
- Mock 标注：候选区 `MOCK` 徽标 + 来源说明 + 页脚状态。
