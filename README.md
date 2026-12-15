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
- 所有真人点「出航」后进入自动战斗。多人房间也会在倒计时结束后自动出航。开战时人数多的一方先手，人数相同则比较瞭望提供的先航值，再相同则由本场随机种子决定。双方交替按舱号出手，随机选择敌人，优先攻击带掩护的可见目标。
- 每次交锋同时结算攻击和反击，再处理阵亡及重整。护罩抵消一次伤害，连击让存活的攻击者追加一击，横扫会波及目标的相邻舱位。队员可以靠入场、受伤、破盾、阵亡和复仇等触发串起种族配合。胜方按幸存战斗单位的总阶级加 1 计算船况伤害，单轮最多 4 点。
- 返港时按幸存的原船员结算运力。每箱货物得 1 分，完成合约再得额外积分和奖励。护送合约检查出航时分在 6、7 号舱位并存活的队员。重整的原船员可以返航，战斗中召唤的临时单位只参与交锋。船况影响交付，所有船队都参加七轮。
- 主动船长可在招募阶段消耗补给，布置一次本轮战斗调度。被动船长在条件满足时自动触发。调度触发会显示在观战和回放中。完成两份合约后可以免费领取一次专属伙伴。

内容版本为 **star-harbor-voyage-4**。全卡库有 192 张队员牌、92 名船长及其 92 名伙伴、97 张战术牌、65 张临时队员牌、2 张装备牌、14 份合约和 32 种奖励。每局从十个种族中随机开放五个，同一局的船长和补给包共用这组种族，中立卡始终可用。双种族队员有一个种族开放即可出现。战斗技能可在队员详情查看。 [卡池定义](packages/content/src/voyage-cards.ts)

## 队员出场语音

349 名队员都有独立的「称号·角色名」。招募并上场、从待命区上阵成功后播放中文台词，连续上阵时前一句在 80 毫秒内淡出。语音跟随「交互音效」开关。客户端只为商店和待命区的队员预加载音频，确认上阵后超过 600 毫秒才就绪的语音会跳过。

配音表 [crew-voices.json](packages/content/src/crew-voices.json) 按卡牌 ID 维护角色名 `name`、台词 `text`、中文音色编号 `speaker`、语速 `speed`。可用 `reading` 单独修正多音字的读法。编辑台词后，重新生成相应的 MP3 并一同提交。游戏和常规构建直接使用已生成的音频。改动角色名会改变卡池内容，已发布的版本需要另升版本号并运行 `node design/star-harbor-cards/build.cjs` 更新图鉴。

仅重新配音时需要 Python 和本地 Kokoro v1.1 中文模型。以下 PowerShell 示例在临时目录安装工具并生成砂柚的语音。省略末尾的卡牌 ID 可生成全部语音。

```powershell
$work = Join-Path $env:TEMP 'star-harbor-voice-v2'
python -m venv "$work\venv"
$python = "$work\venv\Scripts\python.exe"
& $python -m pip install sherpa-onnx==2.0.4 numpy==2.5.5 imageio-ffmpeg==0.8.2
curl.exe -fL -o "$work\kokoro.tar.bz2" https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2
if ((Get-FileHash "$work\kokoro.tar.bz2").Hash -ne 'b78e1ac42b852e839cceaafbe88f66806bf5860992d1d7b9a3f2ad1198427aed') { throw '模型校验失败' }
tar.exe -xjf "$work\kokoro.tar.bz2" -C $work
& $python tools/crew-voices.py --model "$work\kokoro-multi-lang-v1_1" harbor-crew-beast-1
& $python tools/crew-voices.py --check
```

`--check` 使用 FFmpeg 全量解码，检查单声道、24 kHz 采样率、时长、响度和峰值。只运行检查时可省略模型和 sherpa-onnx。

## 存档与测试

默认用内存保存房间。需要跨重启保存时，将 .env.example 复制为 .env 并填写 DATABASE_URL，再运行 corepack pnpm content:migrate。迁移命令将当前卡池写入 autobattler_content，重复执行同一版本的同一份内容是安全的。服务端通过 /api/content 提供本局使用的目录。

房间和回放按内容、规则和协议版本隔离。升级至 `star-harbor-voyage-4` 后保留旧版卡池记录，旧版房间和回放需要使用对应版本打开。未开局或已完成的房间保留 24 小时。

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
