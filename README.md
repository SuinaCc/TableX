<div align="center">

<img src="src/assets/brand-icon.png" width="96" alt="TableX Logo" />

# TableX

**本地优先的 AI 圆桌与私聊工具**

把多个 AI 模型放进同一张圆桌，让它们讨论、评审、收敛并交付结果；也可以像普通聊天工具一样单独私聊。

[![CI](https://github.com/SuinaCc/TableX/actions/workflows/ci.yml/badge.svg)](https://github.com/SuinaCc/TableX/actions/workflows/ci.yml)
[![Windows](https://img.shields.io/badge/platform-Windows-0078D6?logo=windows&logoColor=white)](#安装)
[![Version](https://img.shields.io/badge/version-v0.21.0-blue)](#版本记录)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](#许可证)

</div>

---

## 项目简介

TableX 是一个面向单人使用的桌面端 AI 协作工具。它把不同厂商的模型组织为独立成员，支持私聊、多模型圆桌、任务编排、运行历史、用量统计和交付物导出。

与单一模型聊天工具不同，TableX 更关注完整任务流程：

```mermaid
flowchart LR
    A[下发任务] --> B[主持成员澄清与规划]
    B --> C[各成员独立初稿]
    C --> D[交叉评审]
    D --> E[收敛与交付]
```

TableX 采用本地优先设计：API Key、聊天记录、运行历史和交付物默认保存在本机，不依赖项目自建云端服务。

> 完整产品定义见 [docs/PRD.md](docs/PRD.md)；产品演进路线图与分阶段实施任务书见 [docs/ROADMAP.md](docs/ROADMAP.md)；Phase 0 代码审计报告见 [docs/PHASE0-AUDIT.md](docs/PHASE0-AUDIT.md)；Phase 8/9 落地范围与待办见 [docs/PHASE8-9-NOTES.md](docs/PHASE8-9-NOTES.md)；Sprint 1 圆桌体验重构说明见 [docs/SPRINT1-NOTES.md](docs/SPRINT1-NOTES.md)。

## 功能特性

- **多模型圆桌**：多个成员按“澄清与计划 → 独立初稿 → 交叉评审 → 收敛交付”四轮协作。
- **独立私聊**：每个成员拥有独立会话，支持流式回复、停止、重试和连续追问。
- **18 个内置服务商**：支持 Anthropic、OpenAI、Google Gemini、DeepSeek、通义千问、MiniMax、Kimi、GLM、Ollama 等，也支持自定义 Base URL 与协议。
- **API 与网页版双模式**：API 模式直连模型服务；网页版模式复用 ChatGPT、Claude、Gemini 的桌面网页会话。
- **多圆桌管理**：支持新建、切换、重命名、删除和拖拽排序，不同房间的任务与运行记录相互隔离。
- **本地数据持久化**：桌面端使用 SQLite 保存会话、圆桌运行、交付物和用量记录。
- **用量与预算**：按模型统计 Token 和估算费用，支持月度软预算。
- **交付物导出**：支持 Markdown、HTML 和打印 PDF。
- **桌面体验**：无边框窗口、Liquid Glass 视觉、深浅主题、开机自启和 GitHub Release 更新检查。

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端 | React、TypeScript、Vite、Zustand |
| 桌面端 | Tauri 2、Rust、WebView2 |
| 数据存储 | SQLite（WAL）、Windows Credential Manager |
| 网络 | `reqwest`、SSE、Tauri Channel |
| 测试 | Vitest |
| CI | GitHub Actions（Windows） |

## 安装

### 方式一：下载安装包

安装包发布后可从 [Releases](https://github.com/SuinaCc/TableX/releases) 下载。

当前桌面端仅面向 Windows，安装包未做代码签名。

### 方式二：从源码运行

#### 浏览器模式

要求：

- Node.js 20+
- pnpm

```bash
pnpm install
pnpm dev
```

打开 <http://127.0.0.1:5173>。

> 浏览器模式仅建议用于本地开发调试。由于无法使用 Rust 凭据与代理层，API Key 会保存在 `localStorage` 中。

#### Windows 桌面模式

额外要求：

- Rust stable（MSVC 工具链）
- Visual Studio Build Tools 的“使用 C++ 的桌面开发”组件
- WebView2 Runtime（Windows 11 自带）

先加载 MSVC 环境，再启动 Tauri：

```bat
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
pnpm desktop
```

打包安装程序：

```bat
pnpm desktop:build
```

产物位于：

```text
src-tauri/target/release/bundle/nsis/
```

如果本机安全软件拦截 release 构建，可尝试 debug 构建：

```bat
pnpm tauri build --debug
```

产物位于：

```text
src-tauri/target/debug/bundle/nsis/
```

## 快速开始

1. 启动 TableX。
2. 打开“设置 → 模型与 API”。
3. 点击“添加模型”，选择服务商并填写模型配置。
4. 填入 API Key；本地 Ollama 或自建无鉴权服务可以留空。
5. 点击“测试连接”，确认可用后保存。
6. 进入私聊，或创建圆桌并开始任务。

圆桌会包含所有已配置成员，至少需要一位成员。第一位成员负责主持并协调后续讨论。

## 网页版聊天

桌面端可以在不配置 API Key 的情况下使用网页版模型会话：

1. 在模型设置中展开使用 Anthropic、OpenAI 或 Google Gemini 预设的成员。
2. 点击“打开并登录”，在打开的 WebView2 窗口中完成登录并进入对话。
3. 打开“网页版聊天”开关并保存。
4. 返回私聊或圆桌发送消息。

说明：

- 网页窗口复用应用共用的 WebView2 配置。
- TableX 只驱动输入框并读取回复，不读取或导出 Cookie、密码。
- 网页版依赖第三方站点页面结构，站点改版可能导致适配失效。
- 网页请求不会产生 Token 用量与费用记录。

## 配置

### 数据存储

| 类型 | 桌面端位置 |
|---|---|
| 数据库 | `%APPDATA%\com.tablex.desktop\tablex.db` |
| API Key | Windows Credential Manager |
| 凭据服务名 | `com.tablex.desktop` |
| 凭据条目 | `provider:<id>` |

浏览器调试模式使用 `localStorage` 保存配置、会话和用量数据。

### 环境变量

| 变量 | 说明 |
|---|---|
| `TABLEX_WEBCHAT_<PROVIDER>_URL` | 覆盖网页版聊天地址，例如 `TABLEX_WEBCHAT_CLAUDE_URL` |

## 开发

### 常用命令

```bash
pnpm dev            # 启动前端开发服务器
pnpm test           # 运行 Vitest 测试
pnpm build          # TypeScript 检查 + Vite 构建
pnpm preview        # 预览前端生产构建
pnpm desktop        # 启动 Tauri 桌面开发环境
pnpm desktop:build  # 构建 Windows 安装包
```

### 项目结构

```text
.
├── src/                 # React 前端
├── src-tauri/           # Rust 后端与 Tauri 配置
├── public/              # 静态资源
├── docs/                # 产品需求文档
└── .github/workflows/   # GitHub Actions CI
```

### 架构说明

| 层 | 职责 |
|---|---|
| React 前端 | 界面、消息流、设置与状态管理 |
| Rust 命令 | 凭据、模型请求、流式事件、数据库和系统能力 |
| 凭据层 | Windows Credential Manager |
| 数据层 | SQLite WAL |
| 网络层 | API 使用 `reqwest` + SSE；网页版使用独立 WebView2 窗口与注入适配脚本 |

前端通过 `src/services/platform.ts` 判断运行时：浏览器模式使用原生 `fetch`/SDK，Tauri 模式使用 Rust 传输层。

## 隐私与安全

- API Key 默认保存在 Windows Credential Manager，不写入前端存储。
- 聊天记录、运行历史、交付物和用量数据默认保存在本机 SQLite。
- 所有 API 请求由 Rust 进程发出，前端不直接持有明文 Key。
- 浏览器调试模式仍使用 `localStorage`，仅适合本机自用。
- 请勿在 Issue、Pull Request 或截图中提交 API Key、Cookie 或个人数据。

## 路线图

- [x] Windows 桌面端
- [x] 多模型私聊与圆桌协作
- [x] API 与网页版双模式
- [x] 本地 SQLite 持久化与用量统计
- [ ] macOS 适配与验证
- [ ] Word 交付物导出
- [ ] 附件、语音与 MCP 插件能力

## 已知限制

- 网页版聊天依赖第三方站点 DOM，站点改版可能导致适配失效。
- 侧边栏费用基于内置公开单价和固定汇率估算，不代表厂商实际账单。
- Windows 安装包尚未代码签名。
- macOS 打包尚未验证。
- 浏览器模式会使用 `localStorage`，不适合共享或生产环境。

## 贡献

欢迎提交 Issue 和 Pull Request。

提交代码前请确保：

```bash
pnpm test
pnpm build
```

提交 Pull Request 时请：

- 保持改动聚焦，并说明目的与影响范围。
- 为新功能补充必要测试。
- 不要提交密钥、个人数据、构建产物或临时文件。
- 涉及用户可见行为变化时，同步更新 README 或 PRD。

## 版本记录

版本发布与变更记录请查看：

- [Releases](https://github.com/SuinaCc/TableX/releases)
- [Commits](https://github.com/SuinaCc/TableX/commits/main)

## 许可证

本项目采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)，Copyright (c) 2026 SuinaCc。该许可证为源码可用许可证，不属于 OSI 认可的开源许可证；GitHub 会归类为 Other。

## 致谢

TableX 的实现受益于以下开源项目：

- [Tauri](https://tauri.app/)
- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Vitest](https://vitest.dev/)
- [Zustand](https://zustand-docs.pmnd.rs/)
- [Lucide](https://lucide.dev/)
- [Motion](https://motion.dev/)
