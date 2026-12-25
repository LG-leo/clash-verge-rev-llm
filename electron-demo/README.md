# Electron Demo 架构验证（独立目录）

本目录是面向本技术验证仓库（Clash Verge Rev / Deepseek-harness-CVR）的**独立且额外的 Electron 架构验证 Demo**，与现有 `src-tauri/`、`crates/`、`web-shims/` 和根 `package.json` 依赖完全隔离。

## 目录结构

- `shared/contract.mjs` / `shared/contract.d.mts`：统一 IPC 契约、安全基线、命令/事件白名单与 Tauri ↔ Electron 架构对比矩阵。
- `main/router.mjs` / `main/router.d.mts`：无 Electron 依赖的主进程 IPC 路由与 `SidecarSupervisor` 状态机，可供单元测试和前端沙箱复用。
- `main/index.mjs`：加固后的 Electron 主进程入口（`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`、CSP 注入、sender origin 校验、单实例锁）。
- `preload/index.mjs`：仅通过 `contextBridge.exposeInMainWorld('cvrElectron', ...)` 暴露白名单能力，不泄露裸 `ipcRenderer`。
- `renderer/index.html` / `renderer/index.mjs`：独立渲染端探针页面。
- `verify.mjs`：真实扫描仓库（`src/services/bindings.ts`、`web-shims/tauri-core.ts`、`src/` 导入耦合、`crates/`）与本目录安全不变量，输出 `report.json`。
- `verify.test.mjs`：使用 `node --test` 验证白名单拦截、origin 校验、状态更新与事件分发。

## 验证命令

```bash
node electron-demo/verify.mjs
node --test electron-demo/verify.test.mjs
```

如需在本机桌面环境启动真实 Electron 窗口，可在 `electron-demo/` 内单独安装 Electron 后运行 `npm start`，避免污染根仓库依赖树。
