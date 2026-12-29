# AI 写作助手 (AI Writing Assistant)

基于 Claude AI 的纯数字中文与双语智能写作软件平台，支持文章、商务报告、邮件沟通与社交媒体文案的结构化起草、自定义模板管理、多格式纯净导出与服务端双重内容安全审核。

## 快速开始

需要 Node.js 20+（推荐 Node.js 24）与 npm。

```bash
npm ci
export JWT_SECRET="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
npm run dev
```

- 前端开发服务：`http://localhost:5173`（自动代理 `/api` 到本地后端）
- 后端 API 服务：`http://localhost:3001`（健康检查：`GET /api/health`）
- 配置 `ANTHROPIC_API_KEY` 后即可启用真实 Claude AI 内容生成；未配置时服务端按 fail-closed 原则返回 `503`，不伪造响应文本。

## 安全与架构亮点

- **服务端 fail-closed 双重内容审核（`api/middleware/moderation.ts`）**：覆盖内容生成、重新生成、模板创建/更新及历史记录编辑；内置抗混淆规范化（NFKC、零宽字符剥离、西里尔/希腊同形字折叠、空格字母合并、Leet 解码、中文标点与 Emoji 去混淆），拦截 CSAM / 露骨 NSFW / 自残 / 严重暴力 / 越狱注入（`HTTP 422`）；生产环境上游审核服务不可用时 fail-closed 返回 `503`。
- **禁止 BYOK / 自定义端点绕过**：拒绝客户端传入 `apiKey`、`baseUrl`、`endpoint`、`customEndpoint`、`providerUrl` 等字段或对应请求头（`HTTP 422 BYOK_NOT_ALLOWED`）。
- **API 纵深防护**：显式 `ALLOWED_ORIGINS` CORS 白名单、`256kb` JSON 体积上限、`/api/auth/*` 与 `/api/content/*` 滑动窗口速率限制、严格的公开 `https://` `avatar_url` 校验，以及统一单一数据源 `api/data/contentStore.ts`。
- **纯数字订阅方案**：Free (`$0/mo`) · Pro (`$19/mo` / `$190/yr`) · Team (`$49/mo` / `$490/yr`)，通过 `GET/POST /api/billing/*` 与 `https://zturnsgo.com/pricing?pack=ai-writing-assistant` 统一呈现。

## 校验与构建命令

```bash
npm run check        # ESLint + TypeScript 类型检查
npm test             # 前端 Vitest 单元测试
npm run test:api     # 后端认证、路由、安全审核与账单集成测试
npm run build        # 构建前端静态产物
npm run build:server # 编译后端 TypeScript
npm run preview      # 本地预览前端构建产物
```

公开支持邮箱：`tony@zturnsgo.com` · 许可：[MIT License](LICENSE)
