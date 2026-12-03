# AI 写作助手

一个面向中文写作的原型。网页用示例文本演示文章、报告、邮件和社媒文案的写作流程。独立的后端 API 可以调用模型，但网页工作台没有接入该 API。

## 在本机试用网页

需要 Node.js 24 和 npm。网页演示不需要模型密钥。

```bash
git clone https://github.com/shengdabai/AI-Writing-Assistant.git
cd AI-Writing-Assistant
npm ci
export JWT_SECRET="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
npm run dev
```

打开 `http://localhost:5173/workspace`。用虚构主题「邀请同事参加读书会」试写一封简短邮件。工作台不要求登录；网页上的注册和登录是演示，不会创建后端账号。API 开发服务默认使用端口 `3001`。不要将开发服务暴露到公网。

## 网页演示与后端 API 的区别

- **网页：** 工作台在浏览器状态中生成和暂存示例文本，不请求模型。历史页加载的是示例记录，不能用来找回刚才的试写结果。
- **直接调用 API：** 后端有独立的注册和内容生成接口。未配置 `ANTHROPIC_API_KEY` 时，生成接口返回配置提示；配置后，生成请求会将写作要求发给 Anthropic。调用可能产生 Anthropic API 费用，由密钥所属的 Anthropic 账户承担；本应用不向注册用户收费。密钥只放在后端环境变量中，试用时只发虚构材料。API 账号和生成记录保存在服务进程内存中，重启后不会保留。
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
