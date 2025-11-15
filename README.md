# Crash 游戏

一个使用 Go 后端与 React 前端构建的多人 Crash 游戏原型。后端维护共享回合、倍率与下注状态，通过 HTTP 和 WebSocket 对外提供服务；前端使用 WebSocket 实时渲染倍率并通过 HTTP 下注或止盈。

## 目录结构

- `cmd/server`：Go 程序入口。
- `internal/game`：Crash 游戏引擎，包含回合循环、倍率增长、下注和止盈逻辑。
- `internal/api`：Gin HTTP 接口与 WebSocket 服务。
- `web/`：React + Vite 前端代码。

## 启动后端

```bash
cd /root/go_project/crash
go run ./cmd/server
```

默认监听 `http://localhost:8080`，提供以下接口：

- `POST /api/bets`：下注或止盈（JSON：`playerId`、`amount`、`action`）。
- `GET /api/state`：查询当前回合与下注快照。
- `GET /api/ws`：WebSocket 推送实时事件。
- `GET /healthz`：健康检查。

## 启动前端（开发模式）

```bash
cd /root/go_project/crash/web
npm install
npm run dev
```

Vite 将运行在 `http://localhost:5173`，并自动代理 `/api` 请求到后端的 8080 端口。

## 构建前端并交付给 Go

```bash
cd /root/go_project/crash/web
npm run build
```

构建结果生成在 `web/dist/`。Go 服务启动时会检测该目录并自动托管静态文件，访问浏览器 `http://localhost:8080` 即可直接打开前端。

## 玩法说明

1. 回合开始前有下注窗口，玩家可通过前端填写昵称与金额后点击“立即下注”。
2. 回合进入运行阶段后倍率按照指数模型增长，直到随机爆点。
3. 在爆点前可以点击“止盈”锁定倍率；未止盈即视为爆点后亏损。
4. WebSocket 会实时广播倍率、下注、止盈、爆点事件，所有玩家共享同一回合。

## 下一步可扩展方向

- 将玩家数据、余额与下注历史持久化至数据库。
- 增加身份验证与更完善的投注限制。
- 引入可验证公平性的爆点算法（例如链式哈希）。
- 编写自动化测试覆盖核心引擎逻辑。

