# 使用教程

从零启动、完整操作一遍、联调后端、部署上线。全程只需要 Node.js 和一个浏览器。

> 仓库地址：<https://github.com/plinkevoke/ZhiHu>  
> 在线 Demo：<https://plinkevoke.github.io/ZhiHu/>（当前为浏览器本地 Mock）

---

## 1. 环境准备

| 依赖 | 版本要求 | 检查命令 |
| --- | --- | --- |
| Node.js | `>= 20.19`（推荐 22 LTS） | `node -v` |
| npm | `>= 10` | `npm -v` |
| 浏览器 | Chrome / Edge 最新版 | 打印 PDF 需要 |

Windows、macOS、Linux 均可。无需数据库、无需 Docker、无需真实知乎账号即可跑通完整 Demo。

```bash
git clone https://github.com/plinkevoke/ZhiHu.git
cd ZhiHu
npm install
```

---

## 2. 启动 Demo（两种模式）

### 模式 A：一键开发模式（推荐）

```bash
npm run dev
```

会同时启动：

- Web：<http://127.0.0.1:5173>
- BFF：<http://127.0.0.1:3001>

打开 5173。右上角出现 `Mock BFF · 3001`，说明前端已经通过 Vite 代理连上 BFF。

### 模式 B：生产构建 + 单端口

```bash
npm run build
npm start
```

打开 <http://127.0.0.1:3001>。BFF 会直接托管 `dist/`，页面和 `/api` 同源，适合现场演示或部署到一台服务器。

### 如果只想看纯前端

```bash
npm run build
npm run preview
```

打开 <http://127.0.0.1:4173>。API 不可达时页面会自动降级到浏览器内置 Mock，并显示「本地演示」。

---

## 3. 页面导览

```text
┌──────────────┬──────────────────────────────┬──────────────────┐
│ 左侧导航      │ 中间文档编辑区                 │ 右侧知乎 AI 助手   │
│              │                              │                  │
│ 新建文档      │ 标题 / 段落 / 自动保存          │ 01 选段           │
│ 文档列表      │ 点击选段 · 拖选局部             │ 02 指令           │
│ 演示路径      │ 字数 / 阅读时长                │ 03 候选与来源      │
│              │ 导出 PDF                      │ 确认 / 撤销        │
└──────────────┴──────────────────────────────┴──────────────────┘
```

- **左侧**：3 篇示例文档、新建、搜索、演示路径。
- **中间**：真实可编辑的文档；点击段落会选中整段，拖选文字会选中局部；所有正文修改自动保存。
- **右侧**：AI 协作状态机。依次完成「选段 → 指令 → 预览 → 确认」。

---

## 4. 完整操作一遍（3 分钟）

### 第 1 步：选中一段原文

点击第 2 段：

> 我们想做的，不是一个悬浮在页面边缘的聊天框，而是一个真正理解上下文、能把结果精准写回原文的 AI 协同文档编辑器。

段右上角出现「整段已选 · 交给 AI」，右侧面板出现：

- 已选原文；
- 第 2 段 / 57 字 / 整段；
- 指令输入框。

也可以拖选其中一句话，右侧会变成「局部选区」。

### 第 2 步：输入修改意图

点击快捷指令「延续这一段，再写两段」，或自己输入：

```text
补充一段有来源支撑的行业判断
```

按 `Ctrl + Enter`（macOS 为 `⌘ + Enter`）或点击「生成候选内容」。

### 第 3 步：预览候选与来源

等待约 1 秒，右侧出现：

- `MOCK` 标记：明确这是演示数据；
- 模式标签：`替换选中段落` 或 `追加到正文`；
- 候选正文；
- 可展开的「对照选中的原文」；
- 「来源与依据」：3 个可在知乎打开的站内搜索入口；
- 底部「放弃 / 确认写入」。

> 此时正文**完全没有变化**。这是产品的核心保护：未确认不写入。

### 第 4 步：确认写入

点击「确认写入」：

- 如果是续写，候选会追加到文末；
- 如果是改写，只替换选中的范围；
- 新内容短暂高亮；
- 左侧字数更新；
- 右侧出现「已精准写入正文」与「撤销本次写入」。

### 第 5 步：撤销

点击「撤销本次写入」，正文恢复，字数恢复。撤销只保留最近一次，适合 Demo。

### 第 6 步：导出 PDF

点击右上角「导出 PDF」：

1. 浏览器打开打印预览；
2. 目标打印机选择「另存为 PDF」；
3. 保存。

打印视图只保留标题、正文、页脚和来源说明，不会输出侧栏、AI 面板、选区框。

---

## 5. 三种后端模式

### 模式 1：BFF 内置 Mock（默认）

`.env` 不配置时：

```dotenv
AGENT_MODE=mock
```

请求链路：

```text
浏览器 5173 → BFF 3001 → shared/mockAgent.mjs
```

适合无网络、无后端、无账号的现场演示。所有结果都带 `mock: true` 和 `MOCK` 徽标。

### 模式 2：独立 Agent 服务（推荐联调）

启动三个服务：

```bash
npm run dev:all
```

此时同时监听 5173、3001、3002。把 BFF 切到远程模式：

```bash
# Windows PowerShell
$env:AGENT_MODE='remote'
$env:AGENT_SERVICE_URL='http://127.0.0.1:3002'
npm run dev:api
```

或复制 `.env.example` 为 `.env`：

```dotenv
AGENT_MODE=remote
AGENT_SERVICE_URL=http://127.0.0.1:3002
AGENT_INTERNAL_TOKEN=dev-internal-token
```

链路变为：

```text
浏览器 5173 → BFF 3001 → Agent 3002 → shared/mockAgent.mjs
```

Agent 默认只监听 `127.0.0.1:3002`，浏览器无法直接访问。

### 模式 3：浏览器本地 Mock（静态部署）

当 3001 不可达时，前端自动降级：

```text
浏览器 5173 / GitHub Pages → shared/mockAgent.mjs
```

顶部徽标变为「本地演示」，候选区出现降级说明。这条路径用于 GitHub Pages 或断网演示。

关闭降级：

```dotenv
VITE_ALLOW_LOCAL_MOCK=false
```

---

## 6. 接口联调教程

### 6.1 健康检查

```bash
curl http://127.0.0.1:3001/api/health
```

期望：

```json
{
  "status": "ok",
  "service": "zhiye-bff",
  "port": 3001,
  "agentMode": "mock"
}
```

### 6.2 调一次生成接口

```bash
curl -s http://127.0.0.1:3001/api/zhihu-assist \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "tutorial-001",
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
    "context": {
      "title": "测试",
      "paragraphs": ["我们想做的，不是一个悬浮在页面边缘的聊天框。"],
      "documentRevision": 0
    },
    "options": { "language": "zh-CN", "maxSources": 3 }
  }'
```

期望关键字段：

```json
{
  "mock": true,
  "candidate": {
    "writeMode": "append_to_document",
    "sources": [{ "site": "知乎", "url": "https://www.zhihu.com/search?..." }]
  }
}
```

完整字段、错误码见 [API.md](API.md)。

### 6.3 失败态与空态

```bash
# 失败注入：返回 503，前端展示错误卡片 + 重试
# 在 instruction 中写入 "触发失败" 或 "[fail]"
```

前端还做了这些保护：

- 空选区 / 空指令：生成按钮禁用；
- 正文变化：旧选区标记 stale，必须重新选择；
- 上游失败：保留原文，展示错误码，可重试；
- 未确认：候选只存在于状态中，不进入 `paragraphs`。

### 6.4 自动冒烟测试

```bash
npm run smoke
```

会检查 health、成功生成、`writeMode`、来源、空指令 400、失败注入 503，共 14 项。

接入真实 Agent 后，用 `SMOKE_EXPECT_MOCK=false` 校验结果不再是 Mock：

```bash
SMOKE_EXPECT_MOCK=false npm run smoke
```

---

## 7. 修改代码的入口

| 想改什么 | 文件 |
| --- | --- |
| 页面布局 / 设计系统 | `src/styles.css` |
| 文档编辑、选段、打印正文 | `src/components/DocumentEditor.tsx` |
| AI 面板、候选、来源、确认栏 | `src/components/AiPanel.tsx` |
| 全局状态机、写回/撤销 | `src/App.tsx` |
| 调用接口、本地降级 | `src/services/zhihuApi.ts` |
| 本地保存在浏览器 | `src/services/documentService.ts` |
| 示例文档 / 快捷指令 | `src/data/seed.ts` |
| BFF 校验 / 转发 / CORS | `server/index.js` |
| Agent Mock / 真实能力接入点 | `server/agent-service.js` |
| Mock 生成逻辑 | `shared/mockAgent.mjs` |
| 接口契约 | `docs/API.md` |

### 接真实知乎 Agent（Weslie）

只改 `server/agent-service.js`：

1. 用 `selection` + `context` 调用知乎搜索 / 直答 / Agent；
2. 返回 `candidate.content`、`candidate.writeMode`、`candidate.sources[]`；
3. 设置 `mock: false`；
4. 来源换成真实、可打开的知乎回答链接。

不需要改前端，也不需要改 BFF。

### 接文档持久化 / PDF（crysis）

替换 `src/services/documentService.ts` 的 `loadWorkspace / persistWorkspace` 为 REST 调用，保持签名不变；接口草案已写在 [API.md](API.md) 第 5 节。

---

## 8. 部署

### 同源服务器部署

```bash
npm ci
npm run build
API_PORT=3001 npm start
```

平台需要放行 3001（或通过 80/443 反代到 3001）。不要直接暴露 3002。

### GitHub Pages

在线地址：<https://plinkevoke.github.io/ZhiHu/>（当前为浏览器本地 Mock）。

仓库已带 `.github/workflows/deploy-pages.yml`，推送到 `main` 会自动构建并部署，也支持在 **Actions → Deploy demo to GitHub Pages → Run workflow** 手动触发。

> 新仓库首次启用 Pages 需要仓库管理员在 **Settings → Pages → Source** 选择 **GitHub Actions**；这是 GitHub 的一次性权限限制，之后的 push 可以自动部署。


构建时自动设置仓库子路径，并开启 `VITE_ALLOW_LOCAL_MOCK=true`，所以即使没有后端，公开链接也能完整操作。

如需接公网 BFF：

- 仓库 **Settings → Variables** 新增 `VITE_API_BASE_URL`；
- BFF 的 `CORS_ORIGIN` 加上 Pages 域名。

### 生产环境建议

- 更换 `AGENT_INTERNAL_TOKEN`；
- 通过 443 终止 TLS；
- 对 `/api/zhihu-assist` 加限流和登录态；
- 文档接口落库后再关闭 localStorage 作为唯一存储；
- 真实来源必须可点击核对，不能把 Mock 当真实引用。

---

## 9. 常见问题

### 页面是空白的

先看浏览器控制台。若是新拉取的仓库，确认执行了 `npm install`；再检查 5173 是否被占用。

### 右上角显示「本地演示」

说明 3001 没启动或健康检查失败：

```bash
npm run dev:api
curl http://127.0.0.1:3001/api/health
```

### 生成一直失败

- 指令里是否包含「触发失败」；
- BFF 日志是否有 4xx / 5xx；
- `AGENT_MODE=remote` 时，3002 是否启动、token 是否一致。

### 端口被占用

```powershell
Get-NetTCPConnection -LocalPort 5173,3001,3002 -State Listen
```

修改 `.env` 后同时检查：

- `VITE_API_PROXY_TARGET`（前端 → BFF）
- `AGENT_SERVICE_URL`（BFF → Agent）
- `CORS_ORIGIN`（浏览器来源）

### 文档被改乱了

浏览器控制台执行：

```js
localStorage.clear()
location.reload()
```

会恢复 3 篇种子文档。

### PDF 没有正文样式

使用 Chrome / Edge；打印预览里关闭「页眉和页脚」，纸张建议 A4。

---

## 10. 项目命令速查

```bash
npm run dev        # Web 5173 + BFF 3001
npm run dev:all    # 再加 Agent 3002
npm run dev:web    # 只启动前端
npm run dev:api    # 只启动 BFF
npm run dev:agent  # 只启动 Agent
npm run build      # 类型检查 + 生产构建
npm start          # 3001 托管 dist
npm run preview    # 4173 预览 dist
npm run check      # TypeScript
npm test           # 单元测试
npm run smoke      # 端到端接口冒烟
```
