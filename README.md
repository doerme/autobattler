# 风暴战棋

PC 浏览器里的 3D 自走棋开发原型。每局 8 个席位，房主可以用 AI 填满房间，也可以邀请好友同玩。玩家招募、升阶并调整七槽阵容，服务端计算自动战斗，Three.js 播放 3D 角色动作。

## 本地启动

需要 Node.js 24 和 pnpm 10。在仓库目录执行以下命令。项目使用 Corepack 选择 `packageManager` 中锁定的 pnpm 版本。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

在浏览器打开开发页面，点击「创建房间」。Fastify 默认监听 `127.0.0.1:3001`，Vite 同源代理 HTTP 和 WebSocket。 [本地开发页面](http://127.0.0.1:5173)

其余 7 个席位默认由 AI 控制。房主可以把任意席位切换为真人并复制一次性邀请链接。好友打开链接后会加入指定席位。真人席位全部有人加入后即可开始对局，房主也可以把空席位切回 AI。刷新页面后可回到原席位。

新房间使用《炉石传说》酒馆战棋第三赛季收官补丁 **26.0.4.173781** 的中文数据。开局从 10 个种族中抽取 5 个，整局共用同一组种族。双种族随从的任一所属种族入选时即可进入卡池，个别卡牌另有酒馆种族要求。

开局时，每个席位从 3 名互不重叠的候选英雄中锁定一名。AI 自动锁定，真人超时后会自动选择本席第一名候选。英雄的起始护甲采用官方低分段数值。招募阶段可在己方英雄旁查看技能、选择目标和购买专属伙伴。伙伴按钮最多购买两次，依次获得一张和两张。胜利或平局降低当前伙伴费用 3 金币，战败降低 2 金币。

招募时可同时查看酒馆随从、上场阵容和待命区。「购买」把随从放入待命区，可点选或拖拽上场。「购买并上场」优先使用最左侧的空席位，需要选择战吼或磁力目标时，选定后才扣金币。所有存活真人点「结束招募」，或招募倒计时结束，全房间同时进入战斗。

开发模式默认将房间保存在进程内。若需要服务重启后恢复，将 `.env.example` 复制为 `.env`，在已有 PostgreSQL 数据库上配置 `DATABASE_URL`。游戏服务启动时创建原型使用的表，数据库用户需要建表权限。

未开局的房间从创建起保留 24 小时，已结算的房间和回放从结算起保留 24 小时。到期后服务会关闭连接并清理房间，启用 PostgreSQL 时也会删除对应记录。旧存档中未记录过期时间的这两类房间，从首次加载起保留 24 小时。

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm start
```

运行 `start` 前先停止开发进程。构建后，Fastify 在 `http://127.0.0.1:3001` 同时提供客户端静态资源和游戏接口。

要在同一局域网内邀请好友，从构建后的服务启动游戏。将 `.env` 中的 `GAME_HOST` 改为 `0.0.0.0`，房主通过主机的局域网 IP 和 `GAME_PORT` 打开游戏并创建房间，好友使用同一地址上的邀请链接。

## 发布到服务器

服务器运行配置、PostgreSQL 和访问方式见 [发布流程备忘](docs/发布流程备忘.md)。

在安装了 Node.js 24、Corepack 和 OpenSSH 的开发机上执行以下命令。发布脚本使用当前工作区的源码，先检查类型、运行测试并构建前端，再通过 SSH 上传到服务器。

```bash
./tools/deploy/release.sh deploy@game.example.com "$HOME/.ssh/autobattler-deploy"
```

部署目标为 Linux x86-64，需要 `curl`、`tar`、`xz`、`flock` 和用户级 systemd。首次配置时在服务器上运行 `loginctl enable-linger "$USER"`，并将发布公钥加入 `~/.ssh/authorized_keys`。开发机需要预先验证并保存服务器的 SSH 主机密钥。

每次发布会在服务器的 `~/autobattler/releases/` 下安装独立版本，切换 `current` 后重启服务，并检查首页和 `/api/health`。检查失败时会恢复上一个版本并重启。服务器环境配置保存在 `~/autobattler/.env`，可设置 `DATABASE_URL` 持久化房间。未配置数据库时，重启会清空现有房间。

```bash
systemctl --user status autobattler
journalctl --user -u autobattler -n 50
```

应用默认监听服务器的 `127.0.0.1:3001`。域名接入前，可建立 SSH 隧道，然后在本机浏览器打开 `http://127.0.0.1:3001`。

```bash
ssh -N -L 3001:127.0.0.1:3001 -i "$HOME/.ssh/autobattler-deploy" deploy@game.example.com
```

域名接入由服务器管理员配置。使用下面的 Nginx 片段替换目标站点内的应用代理 `location`，并为该域名配置有效的 TLS 证书。若 443 已被其他服务使用，管理员需先安排 HTTPS 入口。 [Nginx 反代配置](tools/deploy/nginx-location.conf)

## 模型与特效预览

启动 `corepack pnpm dev` 后，点击首页右上角的「模型与特效」。只预览资源时，可单独运行 `corepack pnpm --filter @autobattler/client dev`。页面可按名称、ID 和类别查找随从、衍生物、英雄或场地，并通过地址栏的 `asset` 参数重开同一资源。 [本地资源预览](http://127.0.0.1:5173/asset-preview.html)

「种族」可与搜索和类别筛选一起使用。双种族随从会出现在对应的两个筛选结果中。英雄按技能或出场条件中明确关联的种族筛选。

拖动预览画布可旋转模型，滚轮缩放。随从可切换普通和金色外观。动作支持待机、移动、攻击、受击、格挡和死亡，可暂停、重播、变速或循环。特效列表根据角色的配置显示可预览的触发效果，使用一个示例目标呈现伤害、增益或召唤。英雄的结算攻击包含蓄力、飞行和命中。

「场地」可逐张预览大草地、大沙漠和机器之城，播放环境动效以及移动、攻击和随从特效。随从和英雄也可切换「演示场地」。预览和正式战斗使用同一套草丛波动、沙尘和火花。草地河岸通过水流搬运泥沙生成，沙丘通过坡面滑落和风向输沙塑形。

「模型信息」可查看当前角色的模型源码、特效源码和内容数据。资源修改仍通过仓库中的文件完成。此页面仅随本地 Vite 开发服务提供。

游戏与资源预览按角色 ID 使用手绘立绘。英雄图在 `apps/client/src/assets/harbor/heroes/`，队员图在 `design/star-harbor-cards/portraits/`，队员图鉴也使用后者。缺少英雄插画时，界面可使用 3D 模型生成的备用头像图集。可在本地开发服务打开 `/hero-portraits.html` 重新导出 `hero-portraits.webp`，并将画布的 `data-index` 同步到 `hero-portraits.json`。

## 仓库结构

| 目录 | 内容 |
| --- | --- |
| `apps/client` | Vite、Three.js、DOM 界面、角色资源和战斗播放器 |
| `apps/server` | Fastify、WebSocket、房间与邀请、指令去重和回放 |
| `packages/game-core` | TypeScript 规则引擎、共享池、对局模拟和本地机器人 |
| `packages/protocol` | Zod 协议、指令、公开状态和战斗事件 |
| `packages/content` | 第三赛季卡牌快照、随从和英雄数值、法术、效果和经济配置 |
| `tools/content-import` | 从原始随从数据生成运行配置 |

## 随从效果

26.0.4 常规池包含 192 名商店随从和 92 名英雄，覆盖 1–6 阶随从及伙伴。纳迦的塑造法术、鲜血宝石和铸币放在待命区，与未上场随从共用 10 个手牌位置。战斗和招募按服务器规则结算，随从详情可查看普通和金色文本、当前关键词及附加亡语。

需要指定目标的战吼可在安排站位后选择目标。普通磁力随从需要一个空位才能合体。机甲加拉克苏斯生成的机械恶魔满场时也可以合体。招募倒计时结束后系统会处理尚未完成的发现。15 点战斗伤害上限在第 8 回合起且已有玩家出局时解除。

修改源卡牌或效果配置后，运行 `corepack pnpm content:import` 生成运行数据，再运行 `corepack pnpm test` 校验。 [中文快照及来源](packages/content/source/battlegrounds-173781-zhCN.json) · [招募效果](packages/content/source/recruit-173781.mjs) · [战斗效果](packages/content/source/combat-173781.mjs)

服务重启时只加载当前内容、规则和协议版本的房间。升级后请创建新房间。随从、伙伴、衍生物和英雄均按卡牌 ID 绑定专属 3D 造型，可在资源预览里查看。 [随从模型](apps/client/src/scene/models) · [英雄模型](apps/client/src/scene/hero-models.ts) · [模型来源](apps/client/public/models/CREDITS.md)
