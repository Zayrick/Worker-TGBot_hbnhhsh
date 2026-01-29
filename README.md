# nbnhhsh-bot（Telegram × Cloudflare Workers）

一个部署在 **Cloudflare Workers** 上的 Telegram 机器人：当用户发送 `/nbnhhsh <文字>` 时，Worker 会调用「能不能好好说话」的接口（`lab.magiconch.com`）对文本中的缩写进行解释，并将结果通过 Telegram 发送回去。

本项目的实现参考了：

- `reference/Worker-TelegramBot`：Worker 上处理 Telegram Webhook、注册 Webhook 的路由结构
- `reference/nbnhhsh.user.js`：`nbnhhsh` 的 `guess` 请求/解析逻辑（提取缩写并 POST 到接口）

---

## 功能

- ✅ Telegram 命令：`/nbnhhsh <文字>`
  - 自动提取文本中的缩写（正则：`[a-z0-9]{2,}`，不区分大小写）
  - 向 `https://lab.magiconch.com/api/nbnhhsh/guess` 发起 POST 请求
  - 将结果用 Telegram `sendMessage` 发回（`parse_mode=HTML`）
- ✅ 支持「回复消息」：回复一条包含缩写的消息后，发送 `/nbnhhsh`（不带参数）也能查询
- ✅ Webhook 安全校验：校验 `X-Telegram-Bot-Api-Secret-Token`
- ✅ 可选安全路径前缀：通过 `ENV_SAFE_PATH` 将所有接口放在专属路径下（减少被扫描的概率）
- ✅ 内置测试：`npm test`

---

## 目录结构（核心）

```text
src/
  index.ts                # Worker 入口（fetch -> router）
  env.ts                  # Env 类型声明（必需的 secrets/vars）
  router.ts               # /endpoint /registerWebhook /unRegisterWebhook
  config.ts               # 读取 env 并生成路径
  handlers/
    message.ts            # /nbnhhsh 消息处理
  services/
    telegram.ts           # Telegram API 封装（sendMessage）
    nbnhhsh.ts            # nbnhhsh guess 调用与解析
test/
  index.spec.ts           # Vitest（Workers runtime）测试
```

---

## 环境变量（必需/可选）

> 建议使用 `wrangler secret put ...` 写入（不要把 Token/Secret 写进仓库）。

### 必需

- `ENV_BOT_TOKEN`
  - Telegram Bot Token（从 @BotFather 获取）
- `ENV_BOT_SECRET`
  - 用于 Webhook 请求校验的 secret（会写入 `setWebhook.secret_token`，并在 `/endpoint` 校验请求头）

### 可选

- `ENV_SAFE_PATH`
  - 安全路径前缀（例如 `mysecret`，最终路径会变成 `/mysecret/...`）
  - 允许输入带/不带斜杠，Worker 会自动做规范化
- `ENV_BOT_USERNAME`
  - 机器人用户名（不含 `@`），用于群聊命令解析 `/nbnhhsh@BotName`
  - 建议配置：避免群聊里出现 `/nbnhhsh@OtherBot` 时被错误响应

---

## 路由说明（Worker 对外接口）

这些路径会自动叠加 `ENV_SAFE_PATH`（若未配置则无前缀）。

- `POST {SAFE_PATH}/endpoint`
  - Telegram Webhook 回调入口
  - 必须带请求头 `X-Telegram-Bot-Api-Secret-Token: <ENV_BOT_SECRET>`，否则返回 403
- `GET {SAFE_PATH}/registerWebhook`
  - 调用 Telegram `setWebhook`，把 webhook 设置为 `{origin}{SAFE_PATH}/endpoint`
  - 成功返回 `Ok`，失败返回 Telegram 的原始 JSON
- `GET {SAFE_PATH}/unRegisterWebhook`
  - 调用 Telegram `setWebhook` 清空 webhook

示例（设置 `ENV_SAFE_PATH=mysecret`）：

- Webhook：`https://<your-worker-domain>/mysecret/endpoint`
- 注册：`https://<your-worker-domain>/mysecret/registerWebhook`
- 取消：`https://<your-worker-domain>/mysecret/unRegisterWebhook`

---

## 快速开始（部署到 Cloudflare Workers）

### 1) 安装依赖

```bash
npm install
```

### 2) 写入 Secrets

```bash
wrangler secret put ENV_BOT_TOKEN
wrangler secret put ENV_BOT_SECRET

# 可选
wrangler secret put ENV_SAFE_PATH
wrangler secret put ENV_BOT_USERNAME
```

### 3) 部署

```bash
npm run deploy
```

部署成功后，Wrangler 会输出你的 Worker 访问地址（例如 `https://xxx.workers.dev`）。

### 4) 注册 Telegram Webhook

用浏览器或 curl 访问：

```text
https://<your-worker-domain>/<SAFE_PATH>/registerWebhook
```

看到返回 `Ok` 即表示 Telegram 已成功配置 Webhook。

---

## 使用方法（Telegram）

### 方式 A：直接命令

```text
/nbnhhsh yyds
```

也可以带一段文本（会自动提取其中的缩写）：

```text
/nbnhhsh 这波 yyds 666
```

### 方式 B：回复消息

1. 在群聊/私聊中回复一条包含缩写的消息
2. 发送 `/nbnhhsh`（不带参数）

---

## 本地开发

```bash
npm run dev
```

注意：Telegram Webhook 需要公网可访问的 HTTPS 地址；本地 `wrangler dev` 通常仅用于调试逻辑。要让 Telegram 回调到本机，需要额外的公网代理/隧道方案（不在本项目范围内）。

---

## 测试

```bash
npm test
```

项目已在 `vitest.config.mts` 限制了测试范围，仅执行 `test/**/*.spec.ts`，避免误跑 `reference/` 与 `node_modules/` 内的测试文件。

---

## 常见问题（FAQ）

### 1) 访问 `/registerWebhook` 不是 `Ok`

- 检查 `ENV_BOT_TOKEN` 是否正确
- 检查 Worker 是否能访问 Telegram（Cloudflare Workers 通常可访问）
- 返回的 JSON 里会包含 Telegram 的错误信息

### 2) 机器人没有响应 `/nbnhhsh`

- 确认 webhook 已成功注册（访问 `/registerWebhook` 返回 `Ok`）
- 确认 `ENV_BOT_SECRET` 与 `setWebhook.secret_token` 一致
- 确认 Telegram 回调请求头 `X-Telegram-Bot-Api-Secret-Token` 校验通过（不通过会返回 403）

### 3) 群聊里 `/nbnhhsh@xxx` 响应异常

建议配置 `ENV_BOT_USERNAME`（不含 `@`）。配置后，Worker 会忽略发给其他 bot 的命令。

---

## 致谢

- nbnhhsh（能不能好好说话）：`https://lab.magiconch.com/nbnhhsh/`
- `reference/Worker-TelegramBot` 与 `reference/nbnhhsh.user.js`

