# Yo 战棋

PC 浏览器里的 3D 自走棋开发原型。每局 8 个席位，房主可以用 AI 填满房间，也可以邀请好友同玩。玩家招募、升阶并调整七槽阵容，服务端计算自动战斗，Three.js 播放 3D 角色动作。

## 本地启动

需要 Node.js 24 和 pnpm 10。在仓库目录执行以下命令。项目使用 Corepack 选择 `packageManager` 中锁定的 pnpm 版本。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

在浏览器打开开发页面，点击「创建房间」。Fastify 默认监听 `127.0.0.1:3001`，Vite 同源代理 HTTP 和 WebSocket。 [本地开发页面](http://127.0.0.1:5173)

其余 7 个席位默认由 AI 控制。房主可以把任意席位切换为真人并复制一次性邀请链接。好友打开链接后会加入指定席位。真人席位全部有人加入后即可开始对局，房主也可以把空席位切回 AI。刷新页面后可回到原席位。

购买随从后点击或拖拽待命区的随从上阵。所有存活真人点「结束招募」，或招募倒计时结束，全房间同时进入战斗。

开发模式默认将房间保存在进程内。若需要服务重启后恢复，将 `.env.example` 复制为 `.env`，在已有 PostgreSQL 数据库上配置 `DATABASE_URL`。游戏服务启动时创建原型使用的表，数据库用户需要建表权限。

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm start
```

运行 `start` 前先停止开发进程。构建后，Fastify 在 `http://127.0.0.1:3001` 同时提供客户端静态资源和游戏接口。

要在同一局域网内邀请好友，从构建后的服务启动游戏。将 `.env` 中的 `GAME_HOST` 改为 `0.0.0.0`，房主通过主机的局域网 IP 和 `GAME_PORT` 打开游戏并创建房间，好友使用同一地址上的邀请链接。

## 仓库结构

| 目录 | 内容 |
| --- | --- |
| `apps/client` | Vite、Three.js、DOM 界面、角色资源和战斗播放器 |
| `apps/server` | Fastify、WebSocket、房间与邀请、指令去重和回放 |
| `packages/game-core` | TypeScript 规则引擎、共享池、对局模拟和本地机器人 |
| `packages/protocol` | Zod 协议、指令、公开状态和战斗事件 |
| `packages/content` | 原始随从数据、92 个商店随从、衍生物、效果和经济配置 |
| `tools/content-import` | 从原始随从数据生成运行配置 |

## 随从效果

商店收录 48705 源表的 92 名随从，覆盖 1–6 阶。招募阶段支持战吼、种族增益、磁力、发现、进化以及回合开始和结束效果。战斗由服务端结算亡语、开战伤害、光环、复生、剧毒、风怒和连锁召唤。随从详情会显示金色效果、当前关键词与附加亡语。

单体战吼先选空站位，再选高亮目标。磁力随从可直接放到友方机械上，满场时也可以合体。发现和进化可在刷新后继续选择，招募倒计时结束时会自动选择第一项。随机召唤的候选来自这 92 名随从，指定衍生物按卡牌效果生成。老瞎眼的冲锋仅作展示，攻击力随双方场上其他鱼人的数量变化。

修改源表、卡牌效果或补充数据后，运行 `corepack pnpm content:import` 生成运行数据，再运行 `corepack pnpm test` 校验。 [逐卡效果](packages/content/source/effects-48705.mjs) · [金色和衍生物数据](packages/content/source/supplement-48705-zhCN.json)

鲭鱼圣者的金色基础属性按原卡翻倍，触发规则沿用普通版本。其余金色效果使用 48705 或文本相同的后续版本记录。三连和金色姆诺兹多的战吼都将金色随从直接置入待命区。 [商店数据](packages/content/src/recruits.json)

92 名商店随从与 16 种可上场衍生物各有独立的 3D 造型，按随从 ID 绑定模型。活性孢子效果也有独立模型定义。角色以分件网格表现鳞片、甲片、毛束和机械结构，四足、飞行、滑行等体型使用对应动作，金色随从的饰件会变为金色。 [模型定义](apps/client/src/scene/models) · [模型来源](apps/client/public/models/CREDITS.md)
