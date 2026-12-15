# Phase 0 项目审计报告

| 项 | 内容 |
|---|---|
| 审计基线 | `main` 分支，单提交 `2502e77`（Add configurable agenda, template presets and delivery budget reserve） |
| 运行环境 | Linux 云主机，Node 22.23.4，pnpm 11.7.0，Vitest 5.1.2，Vite 8，TypeScript 7 |
| 基线验证 | `pnpm test`：7 个测试文件 / 39 用例全部通过；`pnpm build`（tsc --noEmit + vite build）成功 |
| 审计原则 | 只读分析优先；未在运行环境复现的问题不直接改行为；不破坏现有房间、成员、历史与私聊数据 |

> 本报告对应 [ROADMAP.md](./ROADMAP.md) Phase 0（项目审计与基础修复）。后续阶段的所有改动都应以本报告的调用链、数据结构和风险清单为基线。

---

## 1. 审计范围

任务书 2.3 指定的重点文件：

| 层 | 文件 | 审计结论位置 |
|---|---|---|
| 状态管理 | `src/stores/useAppStore.ts` | §3、§5、§6 |
| 状态管理 | `src/stores/useProviderStore.ts` | §4、§6-F7 |
| 圆桌引擎 | `src/services/roundtable.ts` | §3、§5、§6-F6 |
| Provider | `src/services/providers/index.ts`、`types.ts`、`gate.ts`、`webchat.ts`、`presets.ts`、`prompts.ts`、`openai.ts`、`anthropic.ts`、`gemini.ts` | §3、§4、§6-F2 |
| 持久化 | `src/services/roomStorage.ts`、`agendaStorage.ts`、`chatStorage.ts`、`usage.ts` | §4、§6-F4、§6-F5 |
| Rust 后端 | `src-tauri/src/storage.rs`、`providers.rs`、`webchat.rs`、`lib.rs`、`keychain.rs`、`system.rs` | §4、§6-F8、§7 |

## 2. 现有功能清单

### 2.1 前端（React 19 + TypeScript + Zustand + Vite）

- 多服务商、多模型配置；内置预设与自定义端点；API / 网页版（WebView）双通道。
- 圆桌房间：多房间、可配置议程（`Agenda` / `AgendaRound`）、独立思考与交叉评审、主持人收敛轮。
- 圆桌私聊（follow-up）、@成员、追问链路；白板事项；结构化交付物卡片。
- Token / 成本统计与用量账本；历史运行记录可查看、删除。
- 本地偏好（`tablex.prefs`）由 Zustand persist 写入 localStorage。

### 2.2 桌面端（Tauri 2 + Rust + SQLite）

- Rust 侧 Provider 流式请求（OpenAI / Anthropic / Gemini SSE），连接测试。
- SQLite（WAL）持久化：私聊消息、用量事件、房间、房间任务、房间运行快照、房间产物。
- 系统凭据库（OS credential vault）保存 API Key，前端只持有掩码提示。
- 网页版模型经 WebView 适配器接入。

### 2.3 运行形态双路径

代码通过 `isTauriRuntime()` 区分两条存储/传输路径：

- **桌面端**：`invoke` 调用 Rust 命令 → SQLite / 凭据库 / Rust 流式客户端。
- **浏览器调试模式**：localStorage 持久化；前端直连 fetch（无 Rust 存储层）。

后续任何新实体（Persona、Agent、Task、Tool、Skill、Knowledge）都必须同时说明在这两条路径下的存储策略，不能假设 SQLite 一定可用。

## 3. 核心调用链

### 3.1 圆桌主运行链

```text
UI（RoomView / Composer）
  → useAppStore.startLive()            src/stores/useAppStore.ts
      → 校验 roster / isConfigured(configs[id])
      → new AbortController()，记录 runId
      → set(runStatus: 'running', 初始化 messages / whiteboard / budget)
      → runRoundtable(options)         src/services/roundtable.ts
          → 按 AgendaRound 顺序逐轮调度 speakers（顺序执行，单一发言台）
          → speak(agent, round, prompt)
              → streamProvider(agent, request)   src/services/providers/index.ts
                  → withProviderGate(provider, signal, task)   gate.ts（每 Provider 单飞队列）
                  → web: streamViaWebChat；Tauri: streamViaTauri；浏览器: anthropic/gemini/openai 适配
          → emit(RoundtableEvent) 回写 store；emit 内按 runId 过滤过期事件
      → 完成 / 停止 / 出错分支写回 runStatus；finally 持久化快照并刷新房间列表
```

### 3.2 追问（私聊）链

```text
useAppStore.followUp(text)
  → 复用当前 runId；独立 followUpController
  → host 优先，@成员入队；consumeMentions 追加被 @ 的成员
  → streamProvider 逐成员流式回写；watchdog 超时 abort
  → 结束后持久化房间快照
```

### 3.3 持久化链

```text
store 状态变更 → schedulePersist（防抖）→ persistRoomNow()
  → 桌面端：invoke Rust 命令写 SQLite（room_tasks / room_runs / room_artifacts / private_messages / usage_events）
  → 浏览器端：localStorage 键（tablex.room.*.v1）
私聊消息：chatStorage.ts 仅在 Tauri 路径持久化；浏览器模式不落盘。
```

### 3.4 取消与隔离机制（已实现部分）

- `runId` 贯穿主运行与追问；事件回调首先判断 `get().runId !== runId` 再写状态（`useAppStore.ts` emit、followUp、finally 各分支）。
- `stopLive()` 调用 `liveController.abort()`；新一轮 `startLive()` 先 abort 旧控制器。
- Provider 队列 `withProviderGate`：同一 Provider 单飞；signal abort 时等待中的排队任务拒绝 `AbortError`；`finally` 释放队列，不阻塞后续请求。

## 4. 关键数据结构

### 4.1 前端类型（`src/types.ts`）

| 类型 | 职责 | 备注 |
|---|---|---|
| `AgentId` / `AuthorId` | 成员标识；内置 `claude`/`gpt`/`gemini`，自定义 `m-*`；作者可附加 `you` | 成员 id 同时承担 Provider 队列键、房间成员键、凭据条目 id |
| `Agent` | 头像资料 + model / role / tagline | 当前“成员”与模型配置耦合在同一概念 |
| `Agenda` / `AgendaRound` | 可编辑议程；轮次发言者 `host`/`all`/`selected`；`deliver` 标记收敛轮 | 圆桌引擎的驱动结构 |
| `TaskSpec` | 标题、目标、交付物、约束、预算 token | 房间任务定义 |
| `ChatMessage` | 消息/阶段/主持语/白板/交付物/活动事件 | 运行快照的事件载体 |
| `RoomRunSnapshot` | 一次运行的完整快照：runId、status、task、events、whiteboard、deliverable、用量、成本、时间、phaseIndex | 历史记录与重启恢复的数据源 |
| `Deliverable` | 标题、摘要、小节、文件名 | 由 Markdown 解析得到 |
| `AgentActivity` | 活动记录（tool/search/write/check/handoff） | 当前仅展示，尚无对应执行实体 |

### 4.2 Provider 类型（`src/services/providers/types.ts`）

| 类型 | 职责 |
|---|---|
| `ProviderConfig` | 单次请求配置：apiKey、model、baseUrl、preset、protocol、extraModels、mode（api/web）、webUrl、hasKey、keyHint、secretId |
| `ModelEntry` | 已保存模型条目；同时作为圆桌成员出现在房间成员列表 |
| `StreamRequest` / `StreamHandlers` | 请求体与 `onDelta` / `onReplace` / `onUsage` 回调 |
| `TokenUsage` | 输入 / 输出 token 数 |

### 4.3 SQLite 表（`src-tauri/src/storage.rs`）

`private_messages`、`usage_events`、`rooms`、`room_tasks`、`room_runs`、`room_artifacts`；列迁移通过 `ALTER TABLE ... ADD COLUMN` 守卫执行（`sort_order`、`members_json`）。

## 5. 现有测试覆盖

| 测试文件 | 覆盖内容 |
|---|---|
| `services/providers/gate.test.ts` | 同 Provider 串行、跨 Provider 并行、排队中 abort、任务抛错后队列释放 |
| `services/roundtable.test.ts` | 交付物 Markdown 解析（标题/摘要/小节/文件名）、追问 Prompt 组装与去重、交付物摘要注入 |
| `stores/useProviderStore.test.ts` | Provider 状态与配置合并（6 例） |
| `services/usage.test.ts` | 用量账本统计（6 例） |
| `services/providers/presets.test.ts` | 预设解析（5 例） |
| `data/agenda.test.ts` | 议程数据（8 例） |
| `utils/mentions.test.ts` | @成员解析（6 例） |

### 5.1 覆盖缺口（对照任务书 0.3）

| 任务书要求 | 当前状态 | 建议补充方式 |
|---|---|---|
| 自定义 Provider 并发测试 | 部分缺失：队列只对内置 id 预置，自定义 `m-*` 懒加载入队 | 补充纯单元测试：自定义 id 同 id 串行、不同 id 并行 |
| AbortSignal 取消测试 | 已有排队 abort；运行中任务 abort 的传播链未覆盖 | 抽取可注入 transport 的纯接缝后补测 |
| 圆桌停止测试 | 无单元测试；依赖运行时控制器 | 集成测试或 store 级 mock 测试 |
| 多房间切换事件隔离 | 无测试；隔离依赖 `runId` 判断 | store 级测试：切换房间后旧 runId 事件不得写入新房间消息 |
| 私聊与圆桌同时调用 | 无测试；共享同一 Provider 队列 | 队列层并发用例 + store 级编排用例 |
| 存储失败测试 | 无；存储异常当前多为 `.catch(() => {})` 静默 | 注入失败的存储适配，断言 UI 不崩溃、错误可见 |
| 运行恢复测试 | 无；快照可加载，但中断流未重放 | Phase 3 任务恢复机制落地后补测 |

## 6. 潜在问题清单

分级：**高** = 影响数据正确性或后续阶段根基；**中** = 影响可靠性/资源占用；**低** = 边界与清理问题。

### F1（中）切换房间后，在途模型请求仍会继续消耗 token

- 证据：`useAppStore.ts` 的事件回写按 `runId` 过滤（emit、followUp、finally），事件不会污染新房间；但底层 `streamProvider` 请求在切换房间后不会被主动取消，只有停止运行或新一轮启动才 abort 控制器。
- 影响：旧房间在途请求继续计费；结果回到已离开的房间快照。
- 建议：记录当前 `roomId ↔ controller` 映射；切换房间时 abort 非当前房间的在途控制器；在 Phase 2 圆桌 Runtime 升级时一并处理。
- 处置：本轮不改行为，列入 Phase 2 待办。

### F2（低）Provider 队列对自定义成员懒加载，队列条目随成员增长不回收

- 证据：`gate.ts` 队列初始仅含 `claude`/`gpt`/`gemini`；`queues[provider] = current` 在首次调用时为任意 id 创建条目；成员删除后条目仍保留。
- 影响：长期使用下队列 Map 缓慢膨胀；每个条目只是已 resolve 的 Promise，内存占用很小。
- 建议：成员移除时清理对应队列条目；或在队列 settle 后回收。
- 处置：低优先级，随 Phase 3 Agent Runtime 队列设计统一处理。

### F3（中）中断恢复能力缺失：重启后在途运行不会重放

- 证据：`roomStorage.ts` 保存 `RoomRunSnapshot`；重启加载快照恢复消息与白板，但被 abort 的流式请求不会重新发起；快照中的 `running` 状态需要人工判断。
- 影响：对应任务书场景四（跨会话恢复）的基础不足。
- 建议：Phase 3 定义任务状态机（pending/ready/running/waiting/completed/failed/cancelled）与可恢复检查点；先保证“不重复执行已成功操作”，再谈自动续跑。
- 处置：本轮不实现，作为 Phase 3 前置约束记录。

### F4（中）双存储路径能力不对等：浏览器模式私聊不落盘

- 证据：`chatStorage.ts` 仅在 `isTauriRuntime()` 下读写；浏览器调试模式私聊消息只存在内存。
- 影响：调试模式刷新后私聊丢失；后续新实体若只接 SQLite，会在浏览器模式静默失效。
- 建议：每个新实体明确标注存储路径（SQLite / localStorage / 仅内存）；文档化调试模式限制。
- 处置：设计约束，非代码缺陷。

### F5（中）“成员”概念与模型配置耦合，是 Phase 1 的主要解耦点

- 证据：`ModelEntry`（`providers/types.ts`）既是模型条目，又作为房间成员；`Agent`（`types.ts`）把资料、model、role 混在一处；当前不存在独立 Persona 实体。
- 影响：任务书要求的 **Model ≠ Persona ≠ AgentMember ≠ Agent** 边界目前尚未落地；若直接在现有结构上挂人格字段，会重演“所有信息塞进一个 Prompt”的旧问题。
- 建议：Phase 1 先落类型与持久化解耦：`Persona` 独立实体；`AgentMember` 关联 `personaId` + `modelId`；现有 `ModelEntry` 平滑迁移为 Model 配置，不破坏旧成员数据。
- 处置：Phase 1 首要任务，本轮不改动现有结构。

### F6（低）预算预留与耗尽门禁已实现，需保持回归

- 证据：`roundtable.ts` 预留 20%（最低 900 token）给收敛交付轮；`exhausted()` 门禁跳过非交付轮；交付轮豁免。
- 建议：后续调整议程轮次或并发模型时，为预算预留补回归测试。

### F7（低）存储迁移目前为列级守卫，缺少版本化迁移框架

- 证据：`storage.rs` 用条件 `ALTER TABLE` 增补列；未见到 schema version 记录表。
- 影响：Phase 1 之后新增多张实体表时，需要统一迁移顺序、回滚说明与旧库升级校验。
- 建议：引入 schema 版本表；迁移按版本顺序执行；破坏性迁移必须单独评审（符合任务书 2.2 第 10 条与 8.4）。

### F8（低）部分异步失败被静默吞掉

- 证据：多处 `.catch(() => {})`（任务保存、产物保存、房间刷新）；存储失败时 UI 无提示。
- 建议：Phase 0 后续补充错误可见性测试；先不改变静默调用点的行为，避免在未确认存储适配能力前引入新提示噪音。

## 7. 新旧架构兼容方案（映射后续阶段）

| 路线图阶段 | 基于现状的衔接方式 | 兼容约束 |
|---|---|---|
| Phase 1 Persona | 新增 `Persona` 类型与独立存储；`AgentMember { personaId, modelId, role, enabled }`；现有成员迁移为默认 Persona 绑定 | 旧 `ModelEntry` 配置不丢失；旧房间成员列表可正常渲染；Prompt 由独立 Builder 组装，不在业务模块散落 |
| Phase 2 圆桌 Runtime | 保留现有 `Agenda` 机制；在 `RoundtableEvent` 基础上扩展结构化会议事件、观点与分歧记录、结构化决策 | 现有议程轮次、预算预留、停止/追问行为不回退 |
| Phase 3 Agent Runtime | 新增 Agent / Task 状态机与调度器；复用 Provider 队列思路但按 Agent 维度管理 | 任务可取消、可恢复、可观测；输入输出留痕；不把圆桌成员直接等同于执行 Agent |
| Phase 4 Tool Runtime | 工具注册表 + 结构化 `ToolCall` / `ToolResult`；权限分层 read/write/execute/network | 默认无任意文件/命令权限；未授权操作等待审批；工具调用有日志、超时与取消 |
| Phase 5 Skill 系统 | Skill 为流程与知识封装，区别于 Tool；版本化、可启停 | 不把 Skill 逻辑写死进 Agent Runtime |
| Phase 6 验证与交付 | 复用现有 Deliverable 卡片与白板；接入验收标准与交叉审查 | 交付物与任务、会议、Agent 关联 |
| Phase 7 知识管理 | Persona / 项目 / 全局三层记忆；首期 SQLite 全文检索 | 不默认灌入全部历史聊天；记忆可查看管理；项目间隔离 |
| Phase 8 UI 升级 | 圆桌视图与执行视图可互相跳转；必要 UI 随核心能力同步落地 | 不拆成两个独立产品 |
| Phase 9 云协作 | 桌面端稳定后再引入；本期不设计云端架构 | 不提前引入云服务依赖 |

## 8. 本轮未深入、待后续验证项

以下文件/链路本轮仅做模块级浏览，未逐行推导，列入后续阶段的前置检查：

- `src-tauri/src/webchat.rs`：网页版会话生命周期、取消传播、超时与重连行为。
- `src-tauri/src/providers.rs`：SSE 解析分支、取消 token 与前端 AbortSignal 的对应关系。
- `src/services/usage.ts` 与 `src/stores/useUsageStore.ts`：成本口径、跨会话汇总与边界值。
- `src/data/cast.ts`、`presets.ts`：内置成员与预设的派生规则，Phase 1 迁移时需要完整核对。
- Rust 侧存储命令的错误返回与前端 `.catch` 路径对应关系。

## 9. Phase 0 本轮交付与基线

- 基线测试：39/39 通过；生产构建成功（仅 chunk 体积告警，不影响功能）。
- 代码行为变更：**无**。本轮以审计与测试补充为主；未复现的运行时问题按 §6 分级挂到对应后续阶段。
- 建议下一步：确认 F1（切换房间取消在途请求）与 F5（Persona 解耦）的优先级；进入 Phase 1 前先补 §5.1 中可在纯单元层落地的队列与隔离用例。
