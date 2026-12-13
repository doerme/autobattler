# 星渡港

八人 3D 航运自走棋。船队每轮接下交货或护送合约，用补给招募队员并安排七个舱位。服务端结算对抗和返航，七轮后按总积分排名。

## 本地启动

需要 Node.js 24 和 pnpm 10。在仓库根目录运行以下命令。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

在浏览器打开开发页面，点击「创建房间」。Fastify 默认监听 127.0.0.1:3001，Vite 同源代理 HTTP 和 WebSocket。 [本地开发页面](http://127.0.0.1:5173)

其余 7 个席位默认由 AI 控制。房主可以将任意席位设为真人，再生成一次性邀请链接。刷新页面后可以回到原席位。

## 航运合约

- 准备出航时，每名玩家从本轮两份公开合约中选一份。补给包含一名队员，另附货箱或战术牌。所选航线优先提供其对应的开放种族队员。完成合约和推进航程会解锁更高阶的补给包。
- 所有真人点「出航」后进入自动战斗。多人房间也会在倒计时结束后自动出航。双方围绕舱位对位交战，瞭望队员影响先手，护卫可以替邻位迎击。
- 返港时按幸存队员结算运力。每箱货物得 1 分，完成合约再得额外积分和奖励。护送合约检查 6、7 号舱位的幸存队员。船况影响交付，所有船队都参加七轮。
- 船长每轮可消耗补给调度一次。完成两份合约后可以免费领取一次专属伙伴。

内容版本为 **star-harbor-voyage-1**。全卡库有 192 张队员牌、92 名船长及其 92 名伙伴、97 张战术牌、65 张临时队员牌、2 张装备牌、14 份合约和 32 种奖励。每局从十个种族中随机开放五个，同一局的船长和补给包共用这组种族，中立卡始终可用。双种族队员有一个种族开放即可出现。 [卡池定义](packages/content/src/voyage-cards.ts)

## 存档与测试

默认用内存保存房间。需要跨重启保存时，将 .env.example 复制为 .env 并填写 DATABASE_URL，再运行 corepack pnpm content:migrate。迁移命令将当前卡池写入 autobattler_content，重复执行同一版本的同一份内容是安全的。服务端通过 /api/content 提供本局使用的目录。

房间和回放按内容、规则和协议版本隔离。切换到航运合约版本后须新建房间。未开局或已完成的房间保留 24 小时。

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm start
```

测试使用项目随附的航运卡池。运行 start 前先停止开发进程。构建后的 Fastify 服务同时提供客户端资源和游戏接口。

如要在同一局域网邀请好友，在 .env 中把 GAME_HOST 改为 0.0.0.0，房主通过主机的局域网 IP 和 GAME_PORT 打开游戏，好友使用同一地址上的邀请链接。

## 线上发布

前端由 GitHub Pages 托管，线上 HTTP 和 WebSocket 由独立后端提供。协议升级时先发布后端并核对 /api/health 和 /api/content 的版本，再发布 GitHub Pages 或 TapTap 的对应 H5 包。 [线上游戏](https://doerme.github.io/autobattler/) · [发布流程备忘](docs/发布流程备忘.md)

## 模型与特效预览

启动开发服务后，可通过首页的「模型与特效」按名称、ID 和种族查看队员、伙伴、船长和场地。角色按种族及职能生成造型，预览可播放待机、行动、受击和出航整备等效果。 [本地资源预览](http://127.0.0.1:5173/asset-preview.html) · [角色造型](apps/client/src/scene/voyage-figure.ts)

| 目录 | 内容 |
| --- | --- |
| apps/client | Vite、Three.js、交互界面和对局播放器 |
| apps/server | Fastify、WebSocket、房间、内容读取和回放 |
| packages/game-core | 航程、招募、战斗、合约结算和 AI |
| packages/protocol | 指令、公开状态、战斗事件和版本 |
| packages/content | 原创卡池、内容类型和校验 |
