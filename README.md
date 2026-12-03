# AI 写作助手

一个面向中文写作的 Web 原型。输入主题和要求，选择文章、报告、邮件或社媒文案，再按语气和篇幅生成初稿。生成结果需要人工核对，不适合直接发布。

## 在本机试用

需要 Node.js 24 和 npm。不配置模型密钥也能浏览界面并提交试写请求，服务会返回配置提示而不是模型生成的初稿。实际生成需要 Anthropic API 密钥，调用会按账户用量计费。

```bash
git clone https://github.com/shengdabai/AI-Writing-Assistant.git
cd AI-Writing-Assistant
npm ci
export JWT_SECRET="$(openssl rand -hex 32)"
npm run dev
```

在同一个终端，通过环境变量 `ANTHROPIC_API_KEY` 提供你自己的密钥后启动或重启服务，即可试写。不要把密钥放到浏览器端或提交到 Git。开发前端默认在 `http://localhost:5173`，API 默认使用 `3001`；Vite 把 `/api` 请求转发到该端口。请勿将开发服务暴露到公网。

打开页面，注册测试账号，进入工作台。可以用虚构主题「邀请同事参加读书会」试生成一封简短邮件。

## 数据和试用限制

- 生成时，后端会将写作要求发给 Anthropic。只用虚构材料，不输入客户信息、真实邮件或未公开文档。
- 测试账号和生成数据保存在后端进程内存中，重启后不会保留。历史页面不是持久备份，不要依赖它保存作品。
- 仓库包含定价界面；不应把其中的价格或套餐当作已可购买的服务。本 README 不提供托管试用或生产部署入口。

## 源码与验证

| 路径 | 用途 |
| --- | --- |
| [`src/pages/`](src/pages/) | 工作台、模板、历史、登录和注册界面。 |
| [`api/server.ts`](api/server.ts) | Express 开发服务和 API 路由挂载。 |
| [`api/routes/content.ts`](api/routes/content.ts) | 内容生成和使用统计。 |
| [`api/data/userRepository.ts`](api/data/userRepository.ts) | 单进程内存账号存储。 |
| [`src/__tests__/`](src/__tests__)、[`tests/`](tests/) | 前端和 API 回归测试。 |

```bash
npm run check
npm test
npm run test:api
npm run build
npm run build:server
```

参见 [变更记录](CHANGELOG.md)。
