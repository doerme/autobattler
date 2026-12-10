# 炉火战团

PC 浏览器里的 3D 自走棋开发原型。一人对三名机器人，玩家招募、升阶并调整七槽阵容，服务端计算自动战斗，Three.js 播放 3D 角色动作。

## 本地启动

需要 Node.js 24 和 pnpm 10。在仓库目录执行以下命令。项目使用 Corepack 选择 `packageManager` 中锁定的 pnpm 版本。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 [http://127.0.0.1:5173](http://127.0.0.1:5173)，点击「开始训练」。购买随从后点击或拖拽待命区随从到站位，点击「结束招募」进入战斗。页面刷新后会尝试回到同一训练局。Fastify 默认监听 `127.0.0.1:3001`，Vite 同源代理 HTTP 和 WebSocket。

开发模式默认将房间保存在进程内。若需要服务重启后恢复，将 `.env.example` 复制为 `.env`，在已有 PostgreSQL 数据库上配置 `DATABASE_URL`。游戏服务启动时创建原型使用的表，数据库用户需要建表权限。

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm start
```

运行 `start` 前先停止开发进程。构建后，Fastify 在 `http://127.0.0.1:3001` 同时提供客户端静态资源和游戏接口。

## 仓库结构

| 目录 | 内容 |
| --- | --- |
| `apps/client` | Vite、Three.js、DOM 界面、角色资源和战斗播放器 |
| `apps/server` | Fastify、WebSocket、训练房间、指令去重和回放 |
| `packages/game-core` | TypeScript 规则引擎、共享池、对局模拟和本地机器人 |
| `packages/protocol` | Zod 协议、指令、公开状态和战斗事件 |
| `packages/content` | 原始随从数据、92 个商店单位、技能和经济配置 |
| `tools/content-import` | 从原始随从数据生成运行配置 |

修改 `packages/content/source/battlegrounds-48705-zhCN.json` 后，运行 `corepack pnpm content:import` 重新生成商店数据。当前商店收录源文件的 92 个原版随从，覆盖 1–6 阶。随从支持嘲讽和圣盾，其他原版技能在游戏内标注为尚未实装。随从共用三款样例模型。 [商店数据](packages/content/src/recruits.json) · [模型授权](apps/client/public/models/CREDITS.md)
