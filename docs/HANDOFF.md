# 团队协作与交接工作流

> 仓库：<https://github.com/plinkevoke/ZhiHu>  
> 当前基线：`main`（可演示 Mock 闭环）  
> 原则：**先对齐契约，再动自己负责的文件；不跨边界改代码，不用假数据冒充真实能力。**

本文面向 5 个角色：产品负责、Weslie（后端 A / Agent）、crysis（后端 B / BFF / 部署）、Plinkevoke（前端）、唐一然（路演）。

---

## 一、当前基线

| 项 | 状态 |
| --- | --- |
| GitHub 仓库 | <https://github.com/plinkevoke/ZhiHu>，Public，默认分支 `main` |
| 可操作 Demo | 已完成，`npm run dev` → <http://127.0.0.1:5173> |
| Mock 闭环 | 选段 → 指令 → 候选 → 来源 → 确认 → 撤销 → 导出 PDF 全通 |
| Agent 接口 | `POST /v1/zhihu/assist`，独立 3002 服务已备好 |
| BFF | `POST /api/zhihu-assist`、校验、CORS、健康检查、静态托管 |
| 测试 | 单元测试 4 项、接口 smoke 14 项、GitHub Actions CI |
| 真实知乎能力 | 尚未接入，当前全部为 Mock |
| 公开访问 | 仓库已公开；Pages 尚未启用；公网 BFF 尚未部署 |

**main 是稳定展示基线。** 新功能一律从 `main` 开分支，不在 main 直接开发。

---

## 二、角色与修改边界

### 产品负责（thing in itself but for me）

| 项目 | 内容 |
| --- | --- |
| 负责 | 产品定位、目标用户、功能边界、验收标准、产品说明、演示口径 |
| 可修改 | `README.md` 的产品介绍/价值表述、`docs/DEMO_SCRIPT.md` 的叙事、新建 `docs/PRODUCT.md`、`docs/ACCEPTANCE.md` |
| 不可修改 | `src/**`、`server/**`、`shared/**`、`docs/API.md`（需三方同步） |
| 交付 | PRD、功能验收清单、答辩口径、指标定义 |

### Weslie（后端 A / Agent）

| 项目 | 内容 |
| --- | --- |
| 负责 | 知乎搜索 / 直答 / Agent 接入，返回候选内容、写入模式和真实来源 |
| 主文件 | `server/agent-service.js`，可新增 `server/providers/**` |
| 可修改 | `server/agent-service.js`、`server/providers/**`、Agent 专属 env 键、`docs/API.md` 中 Agent 章节（需同步） |
| 不可修改 | `server/index.js`（crysis）、`src/**`（Plinkevoke）、`shared/mockAgent.mjs`（共享，需协调） |
| 交付 | 真实 Agent 接口、来源样例、失败/超时处理、接口测试记录 |

### crysis（后端 B / BFF / 文档 / 部署）

| 项目 | 内容 |
| --- | --- |
| 负责 | BFF、文档持久化、服务端 PDF、CORS/鉴权/限流、公网部署 |
| 主文件 | `server/index.js`，可新增 `server/documents.js`、`server/pdf.js`、`server/middleware/**`、部署配置 |
| 可修改 | `server/index.js`、新增的后端模块、`docs/PORTS.md`、`.env.example` 后端变量、部署文件 |
| 不可修改 | `server/agent-service.js`（Weslie）、`src/**`（Plinkevoke） |
| 交付 | 文档 API、PDF API、生产环境、公网链接、部署说明 |

### Plinkevoke（前端）

| 项目 | 内容 |
| --- | --- |
| 负责 | 网页、交互、状态机、API 客户端、联调、前端构建与截图 |
| 主文件 | `src/**`、`index.html`、`vite.config.ts`、`public/**` |
| 可修改 | `src/**`、`index.html`、`vite.config.ts`、`public/**`、`docs/TUTORIAL.md`、前端测试 |
| 不可修改 | `server/agent-service.js`、`server/index.js`；接口变化必须先改 `docs/API.md` 和 `src/types.ts` 并同步两位后端 |
| 交付 | 可操作页面、真实/ Mock 双模式、联调记录、部署前端 |

### 唐一然（路演）

| 项目 | 内容 |
| --- | --- |
| 负责 | PPT、讲稿、演示顺序、截图/视频、答辩材料 |
| 可修改 | `docs/DEMO_SCRIPT.md`、新建 `docs/roadshow/**`、仓库外的 PPT/视频 |
| 不可修改 | 所有代码、API 契约、环境变量 |
| 交付 | 路演 PPT、3 分钟讲稿、备用视频、答辩问答 |

### 共享区域（必须三方确认）

以下文件属于「共享契约区」，任何修改都要在 PR 中说明，并通知相关角色：

| 文件 | 说明 | 需要谁确认 |
| --- | --- | --- |
| `docs/API.md` | 前后端契约的唯一事实来源 | Plinkevoke + Weslie + crysis |
| `src/types.ts` | 前端类型契约 | Plinkevoke + 改动方 |
| `shared/mockAgent.mjs` | 浏览器 / BFF / Agent 共用 Mock | Plinkevoke + Weslie |
| `package.json` / `package-lock.json` | 依赖与脚本 | 改动方 + 至少一位后端 |
| `.env.example` | 环境变量清单 | crysis + Weslie |
| `.github/workflows/**` | CI / 部署 | Plinkevoke + crysis |

**不允许**：把 `.env`、真实 API Key、账号密码提交到仓库；把 `node_modules`、`dist`、`.tsbuildinfo` 加入 Git。

---

## 三、每个人的标准工作流

### 0. 同步基线

```bash
git checkout main
git pull origin main
```

### 1. 建分支

```bash
# 后端 A
git checkout -b feat/agent-zhihu-real

# 后端 B
git checkout -b feat/bff-documents

# 前端
git checkout -b feat/front-remote-docs

# 产品或路演
git checkout -b docs/product
git checkout -b docs/roadshow
```

### 2. 安装并跑通基线

```bash
npm ci
npm run dev
# 打开 http://127.0.0.1:5173 走一遍选段 → 生成 → 确认 → 撤销
```

不要在不了解基线的情况下直接改代码。至少完整走一遍 Demo，知道「未确认不写入」「选区失效」「失败重试」是什么表现。

### 3. 只改自己的区域

- 先看本文「角色与修改边界」；
- 需要改共享文件时，先发 PR 说明或群里同步；
- 不顺手重排别人文件、不批量格式化全仓。

### 4. 本地自测

```bash
npm run check   # TypeScript
npm test        # Mock / 单元测试
npm run build   # 构建
npm run smoke   # BFF 接口冒烟，需先启动后端
```

前端改动还要在浏览器走一遍：

- 正常生成；
- 取消；
- 确认写入；
- 撤销；
- 空选区 / 空指令；
- 刷新后文档保留；
- 打印预览。

### 5. 提交 PR

PR 描述必须包含：

```md
## 改了什么
## 负责区域
## 是否修改契约（API.md / types.ts）
## 测试证据
- [ ] npm run check
- [ ] npm test
- [ ] npm run build
- [ ] npm run smoke
- [ ] 浏览器截图/录屏（前端必填）
## 风险与回滚
```

### 6. 评审与合并

- 至少 1 位相关角色 approve；
- 涉及 `docs/API.md` / `src/types.ts` 的变更，需要 Plinkevoke + Weslie + crysis 三方确认；
- 合并前确保 CI 绿；
- 合并后由 crysis 决定是否部署，由 Plinkevoke 更新截图。

### 7. 部署与回归

- 前端部署：Plinkevoke / crysis；
- BFF 部署：crysis；
- Agent 部署：Weslie（只内网）；
- 部署后由产品 + 路演重新走一遍主流程。

---

## 四、各角色的具体执行步骤

### 1. Weslie：接入真实知乎 Agent

**目标**：把 `server/agent-service.js` 的生成逻辑替换为真实知乎搜索 / 直答 / Agent，同时保持响应结构不变。

**允许改**

- `server/agent-service.js`
- 新增 `server/providers/**`（如 `zhihu.js`）
- Agent 相关 env 键（在 `.env.example` 增加占位）
- `docs/API.md` 的 Agent 章节（需同步）

**禁止改**

- `server/index.js`（BFF 归 crysis）
- `src/**`（前端归 Plinkevoke）
- `shared/mockAgent.mjs`（共享，先协调）

**步骤**

1. 拉取 main，建 `feat/agent-zhihu-real`。
2. 阅读 [API.md](API.md) 第 4 节和 [agent-service.js](../server/agent-service.js)。
3. 在 `.env` 配置服务端密钥（不要提交）：

   ```dotenv
   AGENT_MODE=remote
   ZHIHU_API_BASE=...
   ZHIHU_API_KEY=...
   AGENT_INTERNAL_TOKEN=dev-internal-token
   ```

4. 实现真实调用：输入 `instruction + selection + context`，输出：

   ```json
   {
     "mock": false,
     "candidate": {
       "content": "真实候选内容",
       "writeMode": "replace_selection | append_to_document",
       "rationale": "为什么这样改",
       "sources": [
         {
           "id": "src_1",
           "title": "具体知乎回答标题",
           "url": "https://www.zhihu.com/question/.../answer/...",
           "site": "知乎",
           "author": "作者",
           "excerpt": "可核对的摘要",
           "kind": "zhihu_answer",
           "mock": false
         }
       ]
     }
   }
   ```

5. 保证 `sources[].url` 是**具体可打开的真实链接**，不是占位符；无法保证时保留 `mock: true`，不要伪装。
6. 错误映射：上游超时 → 504 / `AGENT_TIMEOUT`；上游报错 → 502 / `AGENT_UPSTREAM_ERROR`；不要让异常直接 500。
7. 本地验证：

   ```bash
   npm run dev:agent
   curl -X POST http://127.0.0.1:3002/v1/zhihu/assist \
     -H "Content-Type: application/json" \
     -H "X-Internal-Token: dev-internal-token" \
     -d '{"instruction":"改写","selection":{"text":"测试"}}'
   ```

8. 切 BFF 到远程模式后跑：

   ```bash
   npm run dev:api
   SMOKE_EXPECT_MOCK=false npm run smoke
   ```

   Windows PowerShell：

   ```powershell
   $env:SMOKE_EXPECT_MOCK='false'
   npm run smoke
   ```

**验收**

- [ ] `POST /v1/zhihu/assist` 返回 `mock: false`
- [ ] `sources` 至少 1 条，URL 可打开
- [ ] 续写指令返回 `append_to_document`
- [ ] 超时/错误有明确 code
- [ ] `SMOKE_EXPECT_MOCK=false npm run smoke` 通过
- [ ] 没有把密钥写入代码、日志或前端

---

### 2. crysis：文档持久化、服务端 PDF、部署

**目标**：把当前 localStorage / 浏览器打印，升级为可选的后端文档与 PDF 能力，并完成公网部署。

**允许改**

- `server/index.js`
- 新增 `server/documents.js`、`server/pdf.js`、`server/middleware/**`
- `docs/PORTS.md`
- `.env.example` 后端变量
- 部署配置（Docker / 反向代理 / 平台配置）
- 可新增后端测试，但不要改前端测试

**禁止改**

- `server/agent-service.js`（Weslie）
- `src/**`（Plinkevoke）
- 不要把 3002 暴露到公网

**步骤**

1. 建 `feat/bff-documents`。
2. 从 [API.md](API.md) 第 5 节开始，实现预留接口：

   ```text
   POST /api/documents
   GET  /api/documents/:id
   PUT  /api/documents/:id
   POST /api/documents/:id/export
   ```

3. 存储选型：比赛 Demo 可用文件 / SQLite；若引入 PostgreSQL，新增 5432 与连接配置，并更新 PORTS.md。
4. 服务端 PDF 输出 `application/pdf` 或下载 URL；前端如何调用写进 API.md，由 Plinkevoke 接按钮。
5. 安全边界：

   - 生产更换 `AGENT_INTERNAL_TOKEN`；
   - `/api` 加鉴权 / 限流（至少对生成接口）；
   - CORS 只允许正式前端域名；
   - 3002 只允许 BFF 访问。

6. 部署：构建 `dist`，反向代理 80/443 到 3001；配置 `.env`；健康检查。
7. 验收：

   ```bash
   npm ci
   npm run build
   npm run smoke
   curl http://<host>/api/health
   ```

**验收**

- [ ] 文档 API 可创建、读取、更新
- [ ] PDF 接口返回可下载文件
- [ ] 3002 未暴露公网
- [ ] 健康检查 / CORS / 错误码正常
- [ ] 公网前端能完成主流程
- [ ] PORTS.md 与 `.env.example` 已更新

> 当前前端仍使用 `src/services/documentService.ts` 的 localStorage。crysis 完成后，由 Plinkevoke 在单独 PR 中切换适配器；crysis 不要直接改前端。

---

### 3. Plinkevoke：前端联调与体验收口

**目标**：在真实 Agent、文档 API、PDF API 就绪后，保持交互不变，完成切换与验收。

**允许改**

- `src/**`
- `index.html`、`vite.config.ts`、`public/**`
- `docs/TUTORIAL.md`、前端截图

**禁止改**

- Agent 真实调用逻辑
- BFF 业务实现
- 在不通知后端的情况下修改 `docs/API.md` / `src/types.ts`

**步骤**

1. 建 `feat/front-remote-docs`。
2. 接真实 Agent：
   - 后端返回 `mock:false` 时，候选区不再显示 `MOCK`（已实现，回归验证）；
   - 来源卡片显示具体回答链接；
   - 验证 `append_to_document` 与 `replace_selection`。
3. 接文档 API：
   - 在 `src/services/documentService.ts` 保持 `loadWorkspace / persistWorkspace` 签名；
   - 切换为 REST 调用，失败时回退 localStorage；
   - 刷新、切文档、撤销、并发更新都要测。
4. 接服务端 PDF：
   - 保留浏览器打印作为降级；
   - 新按钮走 `POST /api/documents/:id/export`；
   - 失败时提示并允许打印。
5. 公网部署：
   - 配置 `VITE_API_BASE_URL`；
   - CORS 域名对齐；
   - GitHub Pages 使用 `VITE_ALLOW_LOCAL_MOCK=true` 时保持可演示。
6. 验收：`npm run check`、`npm run build`、浏览器全流程 + 截图。

**验收**

- [ ] 真实 Agent 模式不出现 `MOCK`
- [ ] 真实来源可点击
- [ ] 文档保存/刷新/切文档正常
- [ ] 服务端 PDF 成功；失败降级打印
- [ ] 公开链接能完成主流程，或明确显示「本地演示」

---

### 4. 产品负责：PRD 与验收

**目标**：把「能演示」变成「可解释、可验收、可答辩」。

**允许改**

- `README.md` 文案
- `docs/DEMO_SCRIPT.md`
- 新建 `docs/PRODUCT.md`、`docs/ACCEPTANCE.md`

**禁止改**

- 代码、API 契约、环境变量
- 不要承诺未实现的能力（例如「已接入真实知乎」）

**步骤**

1. 体验当前 Demo，记录真实操作路径。
2. 写 `docs/PRODUCT.md`：
   - 目标用户；
   - 三个核心痛点；
   - 产品边界（做什么 / 不做什么）；
   - 与通用 AI 写作工具的差异；
   - 知乎内容生态的价值；
   - 成功指标（可用定性 + 可验证的定量）。
3. 写 `docs/ACCEPTANCE.md`：把 [DEMO_SCRIPT.md](DEMO_SCRIPT.md) 的验收项变成可勾选清单。
4. 与 Plinkevoke 对齐文案，确保界面文案与 PRD 一致。
5. 与唐一然对齐 3 分钟主线，删掉演示中容易超时/失败的分支。

**验收**

- [ ] PRD 能解释「为什么是知乎」「为什么不是聊天框」
- [ ] 每个功能都有验收项
- [ ] 不包含未实现承诺
- [ ] 与 README、界面文案一致

---

### 5. 唐一然：路演与演示材料

**目标**：把产品讲清楚，并准备可回放的演示材料。

**允许改**

- `docs/DEMO_SCRIPT.md`
- `docs/roadshow/**`
- 仓库外的 PPT / 视频

**禁止改**

- 代码、API、环境变量

**步骤**

1. `npm run dev`，`localStorage.clear()` 重置演示数据。
2. 按 [DEMO_SCRIPT.md](DEMO_SCRIPT.md) 完整走 3 遍，记录卡点。
3. 使用仓库内截图或重新截取：
   - `docs/assets/overview.png`
   - `selection.png`
   - `preview.png`
   - `written.png`
   - `export-preview.png`
4. 制作 PPT：问题 → 方案 → 演示 → 技术架构 → 知乎生态价值 → 团队分工 → 下一步。
5. 录制 2–3 分钟备用视频，覆盖「生成成功」「失败重试」「确认写入」三个关键状态。
6. 准备答辩问答：为什么不用通用大模型？来源可信吗？误写怎么办？商业价值？

**验收**

- [ ] 3 分钟能完整跑通主流程
- [ ] 失败态也有讲法
- [ ] 有备用视频
- [ ] 截图/文案与最新版本一致

---

## 五、接口变更协议

任何跨角色字段变化，按以下顺序：

1. 在 PR 描述里写清楚：新增/修改哪个字段、为什么、影响谁；
2. 先改 `docs/API.md`；
3. 新字段优先做成**可选、向后兼容**；
4. 同步修改 `src/types.ts`、`shared/mockAgent.mjs`、BFF / Agent 实现；
5. 同时跑 Mock 与 Remote 两套模式；
6. 前端截图确认 Mock 标记、来源、写入模式没有回归。

禁止：

- 直接重命名 `candidate.content`、`writeMode`、`sources`；
- 把真实来源伪装成 Mock，或把 Mock 伪装成真实来源；
- 只在某一端加字段，不更新契约。

---

## 六、当前完成进度

图例：✅ 完成 · 🟡 部分完成 · ⬜ 未开始 · ⛔ 阻塞

| 模块 | 负责人 | 状态 | 已完成 | 待完成 |
| --- | --- | --- | --- | --- |
| Web 页面与交互 | Plinkevoke | ✅ | 三栏布局、选段、局部选区、加载/失败/空态、响应式、打印样式 | 真实数据回归、最终视觉收口 |
| 主流程闭环 | Plinkevoke | ✅ | 选段 → 指令 → 候选 → 来源 → 确认 → 撤销 → PDF | 真实 Agent 模式下复测 |
| BFF Mock | crysis / Plinkevoke | ✅ | 健康检查、校验、CORS、失败注入、静态托管 | 鉴权、限流、生产域名 |
| Agent 独立服务 | Weslie | ✅ | 3002 服务、内部 token、契约、Mock 生成 | 真实知乎能力替换 |
| 真实知乎 Agent | Weslie | ⬜ | 接口与字段已预留 | 搜索/直答调用、真实来源、超时重试 |
| 文档持久化 | crysis | ⬜ | 当前 localStorage 可用 | `POST/GET/PUT /api/documents`、数据库 |
| 服务端 PDF | crysis | ⬜ | 浏览器打印视图已完成 | `POST /api/documents/:id/export` |
| 登录 / 限流 | crysis | ⬜ | — | 鉴权、配额、滥用保护 |
| 公网部署 | crysis / Plinkevoke | 🟡 | GitHub 仓库已公开；Pages workflow 已配置 | Pages 启用、公网 BFF、域名、CORS |
| 测试与 CI | Plinkevoke | ✅ | 4 项单测、14 项 smoke、GitHub Actions CI | 真实 Agent 回归用例、E2E |
| 产品 PRD / 验收 | 产品负责 | 🟡 | README、演示脚本、验收清单雏形 | `PRODUCT.md`、正式验收表 |
| 路演 PPT / 视频 | 唐一然 | 🟡 | 3 分钟脚本 | PPT、讲稿、备用视频、答辩问答 |
| 文档 | Plinkevoke | ✅ | README、TUTORIAL、PORTS、API、DEMO_SCRIPT | 随功能更新 |

### 总体判断

- **可演示闭环：已完成**，现场可以完整走通 Mock 流程；
- **真实知乎能力：未完成**，Weslie 接入后前端不需要重写；
- **生产化：未完成**，文档持久化、服务端 PDF、鉴权、公网部署还在待办；
- **公开链接：阻塞**，GitHub Pages 首次启用需要仓库管理员在 Settings 操作一次。

---

## 七、待完成功能与优先级

### P0：比赛演示前必须完成

| 任务 | 负责人 | 依赖 | 完成标准 |
| --- | --- | --- | --- |
| 启用 GitHub Pages 并跑通部署 | crysis / 仓库管理员 | Settings → Pages 手动启用 | 公开链接可打开、可完成主流程 |
| 真实知乎 Agent 接入 | Weslie | 知乎能力 / 凭证 | `mock:false` + 真实来源 + 3 分钟演示不翻车 |
| 产品 PRD 与验收口径 | 产品负责 | 当前 Demo | PRD 与验收表可答辩 |
| 路演 PPT / 备用视频 | 唐一然 | 产品口径 | 3 分钟可完整播放 |

### P1：比赛后 / 上线前

| 任务 | 负责人 | 完成标准 |
| --- | --- | --- |
| 公网 BFF 部署 + HTTPS + CORS | crysis | 前端通过 `VITE_API_BASE_URL` 连接 |
| 文档持久化 API | crysis | 刷新/换设备不丢文档 |
| 服务端 PDF | crysis | 返回可下载 PDF |
| 鉴权 / 限流 | crysis | 未登录不可滥用，生成接口有配额 |
| 真实 Agent 失败回归 | Weslie + Plinkevoke | 超时、空来源、错误码均有 UI 表现 |

### P2：产品化

| 任务 | 负责人 | 说明 |
| --- | --- | --- |
| 多用户 / 团队协作 | 产品 + 后端 | 当前是单用户本地 Demo |
| 文档历史版本 | crysis | 当前只支持最近一次撤销 |
| 端到端自动化 | Plinkevoke | Playwright 覆盖主流程 |
| 来源引用规范 | 产品 + Weslie | 真实回答链接的展示与署名 |
| 数据指标 | 产品 | 生成成功率、确认率、撤销率 |

---

## 八、当前阻塞与依赖

| 阻塞 | 原因 | 解决人 |
| --- | --- | --- |
| GitHub Pages 未启用 | GitHub 不允许 workflow 用默认 token 首次创建 Pages 站点 | 仓库管理员在 Settings → Pages 选择 GitHub Actions |
| 真实知乎 Agent 未接入 | 需要知乎能力/凭证与 Weslie 的实现 | Weslie |
| 公网 BFF 未部署 | 需要服务器/域名/HTTPS | crysis |
| PRD/最终答辩口径未定稿 | 需要产品负责输出 | 产品负责 |
| PPT/视频未完成 | 依赖产品口径与最终 UI | 唐一然 |

---

## 九、合并前检查清单（Definition of Done）

- [ ] 只修改了自己负责的文件，或共享文件已同步
- [ ] `npm run check` 通过
- [ ] `npm test` 通过
- [ ] `npm run build` 通过
- [ ] `npm run smoke` 通过（涉及接口时）
- [ ] 未提交 `.env` / 密钥 / 个人绝对路径
- [ ] 涉及契约的变更已更新 `docs/API.md` 与 `src/types.ts`
- [ ] 前端改动附截图或录屏
- [ ] Mock 结果仍然明确标注，真实结果不被误标为 Mock
- [ ] PR 描述写清回滚方式

---

## 十、常用命令

```bash
# 安装依赖
npm ci

# 本地开发：5173 + 3001
npm run dev

# 三服务：+ Agent 3002
npm run dev:all

# 质量检查
npm run check
npm test
npm run smoke

# 生产构建
npm run build
npm start

# 静态预览
npm run preview
```

远端操作：

```bash
# 拉取最新 main
git checkout main
git pull origin main

# 推送自己的分支
git push -u origin feat/your-branch
```

---

## 十一、相关文档

- [README](../README.md)：项目介绍与快速开始
- [TUTORIAL](TUTORIAL.md)：安装、操作、联调、部署
- [API](API.md)：接口契约与错误码
- [PORTS](PORTS.md)：端口与环境变量
- [DEMO_SCRIPT](DEMO_SCRIPT.md)：3 分钟路演与验收
