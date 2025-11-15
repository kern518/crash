# 开发指南

## 前后端分离开发

本项目采用前后端完全分离的架构，前端和后端可以独立开发和运行。

## 启动开发环境

### 1. 启动后端服务器

```bash
# 在项目根目录
go run ./cmd/server
```

后端服务器将在 `http://localhost:8080` 启动，提供以下 API：
- `GET /healthz` - 健康检查
- `POST /api/bets` - 下注/止盈
- `GET /api/state` - 获取当前状态
- `GET /api/ws` - WebSocket 连接

### 2. 启动前端开发服务器

```bash
# 在 web 目录
cd web
npm run dev
```

前端开发服务器将在 `http://localhost:5173` 启动。

Vite 开发服务器会自动代理 `/api/*` 请求到后端服务器 `http://localhost:8080`。

## 开发流程

1. **启动后端**：运行 `go run ./cmd/server`
2. **启动前端**：在 `web` 目录运行 `npm run dev`
3. **访问应用**：在浏览器中打开 `http://localhost:5173`
4. **修改前端代码**：保存文件后，浏览器会自动热更新（HMR），无需重启服务器
5. **修改后端代码**：需要重启后端服务器才能看到更改

## 重要提示

### 开发模式 vs 构建模式

- **开发模式** (`npm run dev`)：直接使用 TypeScript 源文件，Vite 会实时编译，支持 HMR
- **构建模式** (`npm run build`)：编译 TypeScript 并生成生产版本到 `dist` 目录

**不要在开发时运行 `npm run build`**，因为：
- 会在 `src` 目录生成 `.js` 文件，干扰 Vite 的 HMR
- 开发服务器会优先使用编译后的文件而不是源文件
- 导致需要重启开发服务器才能看到更改

如果意外运行了 `npm run build`，可以清理编译文件：
```bash
cd web
find src -type f \( -name "*.js" -o -name "*.js.map" \) ! -name "*.config.js" -delete
```

### HMR 不工作？

如果修改代码后浏览器没有自动更新，检查：
1. 确保运行的是 `npm run dev` 而不是 `npm run build`
2. 检查浏览器控制台是否有错误
3. 检查 Vite 开发服务器终端是否有错误信息
4. 尝试硬刷新浏览器（Ctrl+Shift+R 或 Cmd+Shift+R）
5. 如果是在容器或远程服务器，文件监听可能需要轮询（已配置）

## 前后端分离的优势

- ✅ 前端修改后立即生效，无需重启后端
- ✅ 前端可以使用 Vite 的 HMR（热模块替换）功能
- ✅ 前后端可以独立开发和部署
- ✅ 后端只提供 API，不服务静态文件

## 生产环境部署

### 构建前端

```bash
cd web
npm run build
```

构建产物在 `web/dist` 目录。

### 部署选项

1. **前后端分离部署**：
   - 前端：部署到 CDN 或静态文件服务器
   - 后端：部署到应用服务器
   - 前端通过环境变量 `VITE_API_BASE_URL` 配置后端 API 地址

2. **后端服务前端**（可选）：
   - 取消注释 `internal/api/server.go` 中的 `serveStaticClient()` 函数
   - 将前端构建产物放在 `web/dist` 目录
   - 后端会自动服务前端静态文件

## 环境变量

### 前端环境变量

- `VITE_API_BASE_URL`：后端 API 基础 URL（生产环境使用）
- `VITE_WS_URL`：WebSocket 服务器 URL（生产环境使用）

在开发环境中，这些变量不需要设置，Vite 代理会自动处理。

## 注意事项

- 后端已启用 CORS，允许来自前端的跨域请求
- WebSocket 连接在开发模式下通过 Vite 代理工作
- 确保后端服务器在 `:8080` 端口运行，前端才能正常连接

