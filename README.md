# ACLClouds Auto-Renew

ACLClouds Free Bot 托管自动续期：登录（过 cap.js PoW 验证码）→ 发现托管服务 → 调续期 API → Telegram 通知。GitHub Actions 每天跑一次。

> 部分代码参考：[github.com/bigxbossm/aclclouds-auto-renew](https://github.com/bigxbossm/aclclouds-auto-renew)

## 环境变量

| 名 | 用途 |
|---|---|
| `ACL_USERNAME` | 登录用户名 |
| `ACL_PASSWORD` | 登录密码 |
| `ACL_SERVER_ID` | 可选，已知服务 uuid（`<SERVER_ID>`）；留空则自动发现 |
| `TG_BOT_TOKEN` | Telegram bot token |
| `TG_CHAT_ID` | Telegram chat id |
| `CAP_POW_WORKERS` | 可选，PoW 并发 worker 数，默认按核数（上限 4） |

**配置位置**：

- **GitHub Actions**：仓库 **Settings → Secrets and variables → Actions**。Secrets 里填 `ACL_USERNAME`、`ACL_PASSWORD`、`ACL_SERVER_ID`、`TG_BOT_TOKEN`、`TG_CHAT_ID`；`CAP_POW_WORKERS` 填在 Variables（可选）。workflow 通过 `secrets.*` / `vars.*` 引用。
- **VPS 本地跑**：项目根目录 `cp .env.example .env`，在 `.env` 里填上述变量，`node with-env.cjs` 自动加载。

## 运行

```bash
cp .env.example .env   # 填账号、TG
npm install
npx playwright install chromium
node with-env.cjs
npm test               # 离线回归：响应分类 + PoW 算法 + 隐藏按钮
```

## 流程

1. Playwright 打开 `/auth/login`，填账号密码；遇 cap.js 验证码走 PoW 求解
2. 经 `/api/client/credits/subscriptions` 发现托管服务（`service_id` 即真实 uuid），`/api/client/hosting/apps/{uuid}/server` 补规格套餐
3. `POST /api/client/hosting/apps/{uuid}/renew`：`200` 成功（新到期在 `renews_at`）；`400 renewal_not_available` 未到窗口按成功；`403 captcha_required` 过 PoW 带 `captcha_token` 重试；`404` 回退旧端点
4. API 失败才启用 UI 兜底：`/server/{uuid}` → `/dashboard/bots` → `/dashboard/projects`，点可见的 Renew/Renouveler/Renouvelez 按钮
5. Telegram：成功 / 未到窗口发最终状态；失败才带截图

## 验证码：cap.js 工作量证明

验证码是 SHA-256 的 proof-of-work（Cap，[tiagozip/cap](https://github.com/tiagozip/cap)）：`challenge` → 对 hashwx 挑战求 nonce → `redeem` 拿 token → 带 `captcha_token` 重发业务请求。求解核心为官方 `hashwx.js`（vendored 到 `vendor/cap/`，wasm base64 内嵌，离线可跑），`node:worker_threads` 多核并行，并发度由 `CAP_POW_WORKERS` 控制。`apiEndpoint` 由页面 `client-bootstrap-data` 注入。

## Telegram

续期成功 / 未到窗口发最终状态（不带图）；失败才发状态 + 续期相关截图。登录与验证码过程不通知。本地截图写 `shots/`。

## GitHub Actions

`.github/workflows/renew.yml`：每天 UTC `23:28`（北京时间次日 `07:28`），也可手动 Run workflow。Secrets 即上表环境变量，经 Actions Secrets 注入。
