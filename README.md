# 知页 · 知乎 AI 协同文档编辑器

> 不是再做一个聊天框，而是把「检索 → 判断 → 写回」放进文档本身。

知乎黑客松参赛 Demo。选中一段原文，用自然语言说出修改意图，获得带来源的候选内容，**确认后**才精准写回正文——替换选段，或续写到文末。

仓库：<https://github.com/plinkevoke/ZhiHu> · 在线 Demo：<https://plinkevoke.github.io/ZhiHu/>（浏览器本地 Mock） · 公网完整版：<http://124.156.134.223:3001>（真前后端链路） · 第一次使用请看 **[使用教程](docs/TUTORIAL.md)**。

![知页主界面](docs/assets/overview.png)

## 项目介绍

### 为什么做

知识工作里，真正耗时的往往不是「打字」，而是写作前后的**信息检索、事实核验和上下文搬运**。一份看似简单的判断，可能要在多个标签页、聊天记录和旧文档之间反复确认。

通用 AI 写作助手解决了「生成」，却没有解决三个更关键的问题：

1. 内容从哪里来，来源是否经得起核对？
2. 修改落在原文的哪个位置，会不会误伤其他段落？
3. 生成结果在用户确认之前，凭什么进入正式文档？

### 知页是什么

知页把知乎的搜索与问答能力，嵌进「正在写的这一段」：

- **检索**：围绕选中内容和用户意图，调用知乎搜索 / 直答 / Agent；
- **判断**：返回候选内容、写入模式和可点击来源，让人做最终判断；
- **写回**：用户确认后，按 `replace_selection` 或 `append_to_document` 精准修改正文。

它不是悬浮在页面边缘的聊天框，而是一个**有来源、有边界、可撤销**的协同编辑器。

### 目标用户

需要频繁查证与输出的内容工作者：产品经理、研究者、媒体编辑、咨询顾问、学生与团队知识管理者。

### 产品原则

- **未确认不写入**：候选内容永远先进入预览，不自动改稿；
- **选区即权限**：AI 只能修改用户明确选中的范围；
- **来源可核对**：每一条候选都带可点击的知乎入口，Mock 明确标注；
- **可撤销**：写入后保留一次快照，允许立即回退；
- **最小摩擦**：把检索、判断、写入压缩进同一条工作流。

## 功能清单

- **沉浸式文档编辑**：像文档一样写作；支持标题、段落、自动保存、字数统计、多文档切换。
- **整段 / 局部选段**：点击选整段，拖选一句话；清楚显示「第几段 / 多少字 / 整段或局部」。
- **自然语言指令**：快捷指令 + 自由输入，`Ctrl/⌘ + Enter` 生成。
- **候选预览**：分别标注「替换选中段落」和「追加到正文」，支持对照原文。
- **来源展示**：每条候选附 3 个可点击的知乎站内来源；Mock 明确标注，不伪装成真实回答。
- **确认写回**：未确认绝不入库；确认后更新正文并高亮新内容，支持一键撤销。
- **完整状态处理**：加载、失败重试、空输入、正文变化导致选区失效、API 不可达降级。
- **导出 PDF**：浏览器打印视图只保留正文，选择「另存为 PDF」即可。
- **可独立联调**：前端 5173、BFF 3001、Agent 3002 三段式，支持 Mock / Real Agent 一键切换。

| 选中一段，描述意图 | 预览候选，核对来源 |
| --- | --- |
| ![选段与指令](docs/assets/selection.png) | ![候选与来源](docs/assets/preview.png) |
| **确认后写回，可撤销** | **导出 PDF：只保留正文** |
| ![确认写入](docs/assets/written.png) | ![PDF 导出效果](docs/assets/export-preview.png) |

> 上面的界面是实际运行截图；示例 PDF 由 `npm run build && npm start` 后通过打印视图生成，见 [docs/assets/export-sample.pdf](docs/assets/export-sample.pdf)。

## 快速开始

```bash
npm install
npm run dev
```

打开 **http://127.0.0.1:5173**。

> 第一次使用？请直接看 **[使用教程](docs/TUTORIAL.md)**：从安装、选段、生成、确认、撤销，到接后端、部署 GitHub Pages 和排障。

演示只需要 5173 + 3001。若要让 BFF 转发到独立 Agent 服务（3002）：

```bash
npm run dev:all
```

生产模式（BFF 同时托管构建产物，一个端口即可演示）：

```bash
npm run build
npm start
# 打开 http://127.0.0.1:3001
```

质量检查：

```bash
npm run check   # TypeScript
npm test        # Mock Agent 单元测试
npm run smoke   # 端到端接口冒烟（需先启动 BFF）
```

## 端口拓扑

| 端口 | 服务 | 负责人 | 作用 |
| --- | --- | --- | --- |
| `5173` | Web / Vite | Plinkevoke | 页面、交互、联调；`/api` 代理到 3001 |
| `4173` | Web Preview | Plinkevoke | 构建产物预览（可选） |
| `3001` | BFF / API Gateway | crysis | 浏览器唯一后端入口；校验、CORS、转发、文档/PDF 接口落点 |
| `3002` | Zhihu Agent | Weslie | 内网 Agent；搜索/直答，返回候选 + 来源 |
| `80/443` | 反向代理 | crysis | 生产 HTTPS；只反代 3001，不暴露 3002 |

浏览器只认识 **3001**。3002 不加入浏览器 CORS 白名单。

完整端口、环境变量和请求链路见 **[docs/PORTS.md](docs/PORTS.md)**；从零操作见 **[docs/TUTORIAL.md](docs/TUTORIAL.md)**。

## 项目结构

```text
ZhiHu/
├─ src/
│  ├─ components/
│  │  ├─ DocumentEditor.tsx      # 文档、选段、标题、打印正文
│  │  ├─ AiPanel.tsx             # 选区 → 指令 → 预览 → 确认
│  │  ├─ Sidebar.tsx             # 多文档、演示路径
│  │  └─ Topbar.tsx              # 保存、复制、导出
│  ├─ services/
│  │  ├─ zhihuApi.ts             # Agent 接口 + 本地 Mock 降级
│  │  └─ documentService.ts      # localStorage 持久化（可替换为后端）
│  ├─ data/seed.ts               # 演示文档
│  ├─ lib/text.ts                # 选区偏移、候选拆段、字数
│  ├─ styles.css                 # 设计系统 + 响应式 + 打印样式
│  └─ App.tsx                    # 状态机与业务编排
├─ server/
│  ├─ index.js                   # BFF :3001
│  └─ agent-service.js           # Mock Agent :3002
├─ shared/mockAgent.mjs          # 浏览器 / BFF / Agent 共用 Mock 引擎
├─ tests/mockAgent.test.mjs      # Mock 逻辑单元测试
├─ scripts/smoke.mjs             # BFF 端到端冒烟测试
├─ docs/
│  ├─ TUTORIAL.md                # 安装 / 操作 / 联调 / 部署教程
│  ├─ HANDOFF.md                 # 团队协作工作流、边界、进度与待办
│  ├─ PORTS.md                   # 端口与运行时拓扑
│  ├─ API.md                     # 前后端接口契约
│  └─ DEMO_SCRIPT.md             # 3 分钟路演脚本与验收清单
├─ .github/workflows/            # GitHub Pages 自动部署
└─ .env.example
```

## 技术栈

| 层 | 技术 | 用途 |
| --- | --- | --- |
| 前端 | React 19 + TypeScript + Vite 8 | 编辑器、状态机、响应式布局 |
| 样式 | 原生 CSS 设计系统 | 纸张质感、打印样式、移动端适配 |
| 图标 | lucide-react | 工具栏与状态图标 |
| BFF | Node.js + Express 5 | 校验、CORS、Agent 转发、静态托管 |
| Agent | 独立 Express 服务 | 知乎能力接入点，当前为 Mock |
| 存储 | localStorage（可替换） | 当前 Demo 文档持久化 |
| 测试 | Node test runner + fetch smoke | 单元测试与端到端接口验收 |

## 核心流程与接口

```text
选中段落 / 局部文本
  → POST /api/zhihu-assist
  → candidate.content + writeMode + sources
  → 用户预览、核对来源
  → 确认：replace_selection 或 append_to_document
  → 最新文档（仅包含确认内容）
```

接口契约、字段约束、错误码、curl 示例见 **[docs/API.md](docs/API.md)**。

当前默认：

```dotenv
AGENT_MODE=mock
```

BFF 使用 `shared/mockAgent.mjs` 返回稳定、可重复的候选结果；浏览器和 Agent 服务复用同一份逻辑，便于在无网络环境下演示。所有 Mock 结果都有 `mock: true` 与 `MOCK` 徽标。

接入真实 Agent：

```dotenv
AGENT_MODE=remote
AGENT_SERVICE_URL=http://127.0.0.1:3002
AGENT_INTERNAL_TOKEN=dev-internal-token
```

## 团队分工与交付边界

| 角色 | 本次落地 | 下一步 |
| --- | --- | --- |
| **Plinkevoke（前端）** | 可操作网页、选段、自然语言指令、AI 预览、来源、确认/撤销、PDF、加载/失败/空态、联调契约 | 接真实 Agent 数据后微调文案与来源卡片；补录演示视频 |
| **Weslie（后端 A）** | 3002 Agent 契约与 Mock 服务已备好 | 用真实知乎搜索/直答/Agent 替换 `server/agent-service.js` 内的生成逻辑，保持响应结构不变 |
| **crysis（后端 B）** | 3001 BFF、健康检查、校验、CORS、可切换远程 Agent、生产静态托管 | 文档持久化、服务端 PDF、公网部署、账号与限流 |
| **产品 / 路演** | 演示脚本、验收清单 | 将 3 分钟脚本翻译为 PPT 与答辩口径 |

前端只需切换环境变量即可联调，不需要改页面。完整的分支流程、文件修改边界、当前进度与待办见 **[docs/HANDOFF.md](docs/HANDOFF.md)**；端口与接口见 [docs/PORTS.md](docs/PORTS.md) 与 [docs/API.md](docs/API.md)。

## 演示脚本

3 分钟完整演示与各种状态验收见 **[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)**。

最短演示路径：

1. 点击第 2 段；
2. 选择「延续这一段，再写两段」；
3. 生成候选，展开「对照选中的原文」，点击来源新窗口打开知乎；
4. 「确认写入」——正文追加两段，右侧可「撤销本次写入」；
5. 点击「导出 PDF」，在打印预览中选择「另存为 PDF」。

## 部署

### 同源生产部署（推荐）

```bash
npm ci
npm run build
npm start
```

BFF 会自动托管 `dist/`，页面和 `/api` 同源，无 CORS 问题。

### GitHub Pages（纯前端公开演示）

在线地址：<https://plinkevoke.github.io/ZhiHu/>（前端使用浏览器本地 Mock，可完整演示）。

推送到 `main` 会自动构建并部署；也可以在 **Actions → Deploy demo to GitHub Pages → Run workflow** 手动触发。

> 新仓库首次启用 Pages 仍需仓库管理员在 **Settings → Pages → Source** 选择 **GitHub Actions**；GitHub 不允许 CI 用默认 token 首次创建 Pages 站点。

构建时：

- `VITE_ALLOW_LOCAL_MOCK=true`：API 不可达时自动使用浏览器 Mock，公开链接仍可完整交互；
- `VITE_BASE_PATH` 自动按仓库名设置；
- 若需连接公网 BFF，在仓库 Variables 中配置 `VITE_API_BASE_URL`，并在 BFF 的 `CORS_ORIGIN` 中加入 Pages 域名。

本地模拟 GitHub Pages 子路径构建：

```bash
VITE_BASE_PATH=/ZhiHu/ npm run build
```

## 已知限制

- 当前是 **Mock 演示**，未调用真实知乎 API；来源指向知乎站内搜索入口，不是具体回答。
- 文档保存在浏览器 `localStorage`，清空浏览器数据会重置；重置演示：控制台执行 `localStorage.clear()` 后刷新。
- PDF 使用浏览器打印，不依赖后端；服务端 PDF 接口已在契约中预留。
- 写入撤销只保留最近一次，适合 Demo 与单步修改场景。

## 设计说明

整体采用「安静的工作台」：暖灰画布、纸质编辑页、知乎蓝作为唯一强交互色。正文使用衬线标题与高行距正文，AI 面板保持工具感而非聊天感——每一步都对应流程图里的「选段 / 指令 / 写入」，用状态机保证**未确认内容永不进入正文**。

## License

MIT
