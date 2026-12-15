# Phase 8 / Phase 9 落地说明

本文记录路线图最后两个阶段在当前代码库中的实际落地范围、未完成项与原因，避免把未实现的能力当作已交付功能。

## Phase 8：UI 与产品体验升级

### 已落地

- `src/stores/useRuntimeStore.ts`：把 Phase 1–7 的纯模块（人格绑定、会议观点/分歧/决策、任务状态机、工具注册表、Skill 注册表、审查门禁、分层记忆）组合为一个可被界面订阅的运行时状态层。
- 各纯模块均有 Vitest 覆盖；`pnpm test` 与 `pnpm build` 在 Linux 云主机上通过。

### 未落地（待桌面端复核）

路线图列出的页面：工作空间、圆桌会议、Persona 人格中心、Agent 管理、任务执行中心、Tool 管理、Skill 管理、知识库、历史记录、系统设置。

这些界面尚未新增，原因：

1. 当前执行环境是 Linux 云主机，无法启动 Tauri + WebView2 桌面窗口，也没有 DOM 渲染测试可用；界面改动只能通过 `tsc` 与 `vite build` 做类型与打包校验，无法验证布局、交互与状态联动。
2. 现有组件（`src/components`）与 `useAppStore` 的房间/私聊视图保持原样，未在缺少桌面复核的情况下改动既有界面。

### 后续衔接清单

- 将 `useRuntimeStore` 接入现有 `RoomView` / `Inspector` / `TaskTab` 等组件，按页面订阅对应状态。
- Persona 绑定接入 `providers/prompts.ts` 的成员 Prompt 组装。
- 桌面端补充组件级渲染测试（jsdom 或 Tauri WebView 自动化）。

## Phase 9：云同步与团队协作（按路线图后置）

路线图将本阶段标为 P3，明确要求单机版本稳定后再引入。当前代码库**未**实现：

- 人格、Skill、知识库、任务的云端同步协议；
- 多设备同步与冲突处理；
- 团队共享人格、共享任务；
- 多人参与圆桌与云端 Agent 执行。

未引入任何远程存储、账号体系或网络协作架构，以避免影响当前桌面端开发节奏。

## 仍待补齐的跨阶段能力

- Tauri / SQLite 侧新表与迁移：persona、meeting 记录、task、review、memory；浏览器 localStorage 路径保持现有调试用途。
- 真实异步任务执行器：把 Phase 3 状态机接到 Provider 调用与 Phase 4 工具执行上，支持取消、错误恢复与进度回写。
- 工具的真实文件/命令后端与审批 UI；当前注册表与权限门禁只定义协议与策略。
- 自定义成员从旧 ModelEntry 到 Persona/绑定的懒迁移。
