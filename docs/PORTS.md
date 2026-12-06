# 端口与运行时拓扑

> 原则：**浏览器只认识 3001（BFF）**。3002（Agent）是内网服务，不加入浏览器 CORS 白名单，也不暴露公网。

## 一、固定端口表

| 端口 | 服务 | 负责人 | 监听地址 | 对外暴露 | 作用 | 配置项 |
| --- | --- | --- | --- | --- | --- | --- |
| `5173` | Web / Vite Dev Server | Plinkevoke | `127.0.0.1` | 仅开发机 | 提供 React 页面、HMR、`/api` 代理；不承载业务逻辑 | `WEB_PORT` |
| `4173` | Web Preview | Plinkevoke | `127.0.0.1` | 可选 | 预览 `npm run build` 产物；API 不可达时自动走本地 Mock | `PREVIEW_PORT` |
| `3001` | BFF / API Gateway | crysis | `0.0.0.0` | 浏览器唯一后端入口 | 鉴权、CORS、限流、请求校验、Agent 转发、文档与 PDF 接口落点、生产环境静态托管 | `API_PORT` |
| `3002` | Zhihu Agent Service | Weslie | `127.0.0.1`（生产内网） | **否** | 调用知乎搜索 / 直答 / Agent，返回 `candidate + writeMode + sources` | `AGENT_PORT` |
| `80 / 443` | 生产反向代理 | crysis | 公网 | 是 | HTTPS 终止，`/` 转发到 3001，`/api` 反代到 3001；不要直接反代 3002 | 部署平台配置 |
| `5432` | PostgreSQL（预留，未启用） | crysis | 内网 | 否 | 文档持久化、协作历史；当前 Demo 用 `localStorage`，不依赖数据库 | `DATABASE_URL` |
| `6379` | Redis（预留，未启用） | crysis | 内网 | 否 | Agent 结果缓存、限流、任务队列 | `REDIS_URL` |

> 5432 / 6379 只是后续上线时的建议预留，**本 Demo 不启动、不依赖**。比赛演示只需 5173 + 3001；需要验证 Agent 独立服务时再启动 3002。

## 二、端口与主流程的对应关系

| 流程图步骤 | 请求路径 | 端口 |
| --- | --- | --- |
| 01 打开 Demo / 粘贴文档 | 浏览器加载页面 | 5173 |
| 02 选中段落 + 输入指令 | 纯前端状态，不发请求 | — |
| 03 调用知乎能力 | `POST /api/zhihu-assist` | 3001 → 3002 |
| 04 生成候选结果 | BFF 原样返回 `content / writeMode / sources` | 3001 |
| 05 预览候选与来源 | 前端渲染；来源链接打开知乎 | — |
| 06 用户确认 | 前端状态机，未确认绝不写回 | — |
| 07 精准写回 | `replace_selection` / `append_to_document` | — |
| 08 保存 / 导出 PDF | `documentService.ts` / 浏览器打印 | 当前本地 |

## 三、请求链路

```text
Browser
  │  http://127.0.0.1:5173
  │  /api/zhihu-assist  (Vite dev proxy)
  ▼
BFF  :3001
  ├─ validateAssistBody()
  ├─ AGENT_MODE=mock   → shared/mockAgent.mjs
  └─ AGENT_MODE=remote → POST http://127.0.0.1:3002/v1/zhihu/assist
                            X-Internal-Token: ******
                              │
                              ▼
                        Agent :3002
                        （Weslie 接入真实知乎能力）
```

生产建议同源部署：`https://demo.example.com/` 提供 `dist`，`https://demo.example.com/api/*` 由 3001 处理。前端不需要知道 3002。

## 四、端口冲突排查

```powershell
# Windows
Get-NetTCPConnection -LocalPort 5173,3001,3002 -State Listen -ErrorAction SilentlyContinue
```

```bash
# macOS / Linux
lsof -nP -iTCP:5173 -iTCP:3001 -iTCP:3002 -sTCP:LISTEN
```

若端口被占用，修改 `.env` 中对应变量并同步调整 `VITE_API_PROXY_TARGET` / `AGENT_SERVICE_URL`，不要只改一端。

## 五、环境变量归属

| 变量 | 归属 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `WEB_PORT` | 前端 | `5173` | Vite 开发端口 |
| `PREVIEW_PORT` | 前端 | `4173` | Vite preview 端口 |
| `VITE_API_BASE_URL` | 前端 | 空 | 空=同源 `/api`；跨域部署时填 BFF 地址 |
| `VITE_API_PROXY_TARGET` | 前端 | `http://127.0.0.1:3001` | 开发代理目标 |
| `VITE_ALLOW_LOCAL_MOCK` | 前端 | `true` | API 不可达时是否回退浏览器 Mock |
| `VITE_BASE_PATH` | 前端 | `/` | 静态部署子路径，如 GitHub Pages 的 `/repo/` |
| `API_PORT` | BFF | `3001` | BFF 监听端口 |
| `CORS_ORIGIN` | BFF | `5173,4173` | 浏览器来源白名单 |
| `AGENT_MODE` | BFF | `mock` | `mock` / `remote` |
| `AGENT_SERVICE_URL` | BFF | `http://127.0.0.1:3002` | Agent 上游 |
| `AGENT_TIMEOUT_MS` | BFF | `15000` | 上游超时 |
| `AGENT_PORT` | Agent | `3002` | Agent 监听端口 |
| `AGENT_HOST` | Agent | `127.0.0.1` | 默认仅回环；容器内网才改 `0.0.0.0` |
| `AGENT_INTERNAL_TOKEN` | BFF ↔ Agent | `dev-internal-token` | 内部调用凭证，生产必须更换 |
