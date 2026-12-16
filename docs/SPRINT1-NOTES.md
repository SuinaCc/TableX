# Sprint 1：核心圆桌体验重构 — 落地说明

本文记录 Sprint 1 各任务的实际落地范围、测试情况与待桌面端复核事项，避免把未验证的界面能力当作已交付功能。

## 已落地

### TASK-03 自动滚动（P0）

- `src/features/meeting/utils/scrollFollow.ts`：底部阈值（默认 80px）、阅读历史暂停跟随、新消息提示等纯规则，无 DOM 依赖。
- `src/features/meeting/hooks/useAutoScroll.ts`：容器引用、底部状态、新消息提示、回到底部；切换房间或运行时重置跟随状态。
- 流式 token 文本更新不改变消息数量，因此不会逐帧强制滚动。
- `RoomView` 的原有强制滚动效果已替换为该 Hook。

### TASK-04 会议状态与进度（P0）

- `src/features/meeting/utils/meetingStatus.ts`：从现有 `RunStatus` 派生展示状态；`waiting` 仅是 `running` 的视图层细化，未改动底层状态机。
- 完成、停止、错误识别为终态展示。

### TASK-05 Runtime 展示适配层（P0）

- `src/features/meeting/adapters/runtimeProjection.ts`：只投影携带匹配 `roomId` 的记录；记录带有 `runId` 时还需与当前运行匹配。缺少房间作用域的全局记录不进入当前会议。
- `src/features/meeting/adapters/meetingEventAdapter.ts`：现有 `ChatMessage` 转为时间线视图模型，保留原消息 id 与回复引用作为 `sourceId`，不伪造引用关系。
- `src/features/meeting/hooks/useMeetingProjection.ts`：按 Store 选择性订阅，组合当前房间消息与有可靠作用域的 Runtime 子集。

### TASK-01 / TASK-02 布局与时间线（P0）

- `src/features/meeting/components/`：会议头部、议程进度、时间线、专家/主持人消息、观点卡、分歧卡、决策卡、摘要与控制条等展示组件。
- 时间线区分消息、阶段、活动、观点、分歧、决策与系统事件；卡片保留来源实体 id。
- 样式复用现有设计 tokens，未引入孤立色值或阴影体系。

### TASK-06 Composer 优化（P1）

- 附件按钮当前没有上传链路，已改为禁用状态，不再弹出“仅提示”的伪功能。
- 发送、Enter 发送 / Shift+Enter 换行、`@` 提及与运行中停止操作保持原有链路。

### TASK-07 视觉与动效（P1）

- 新增卡片、进度条、提示条样式基于 `tokens.css` 现有变量。
- 减少动态效果沿用项目已有的 `prefers-reduced-motion` 与 `reduceMotion` 全局处理，未新增持续装饰动画。

## 测试与构建

- `pnpm test`：21 个测试文件、101 个用例通过（自动滚动规则、状态派生、作用域隔离、事件映射均有覆盖）。
- `pnpm build`：`tsc --noEmit` 与 `vite build` 通过。

## 待桌面端复核（Linux 云主机无法启动 Tauri WebView2）

- 三栏布局、卡片层级与留白的实际渲染效果；需在桌面窗口中检查溢出与遮挡。
- Inspector 各视图（Summary / Tasks / Trace / Whiteboard / Deliverable / History）与投影数据的接线。
- 时间线组件与现有 `MessageList` 的最终合并方式；观点、分歧、决策卡片的引用跳转定位。
- `waitingForInput` 目前没有真实业务信号接入，界面不得自行展示等待状态。
- Runtime 记录在创建时写入 `roomId` / `runId` 的持久化链路（SQLite 表与迁移仍属前序待办）。

## 未引入的能力

- 未新增无业务链路支撑的“追问”“批准”“继续执行”等按钮。
- 未合并 `useAppStore` 与 `useRuntimeStore`；数据归属与订阅边界保持独立。
