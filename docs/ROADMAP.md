# TableX 产品演进路线图与 AI Agent 开发实施任务书

| 项目 | 内容 |
|---|---|
| 文档版本 | v1.0（路线图基线） |
| 目标分支 | main |
| 关联文档 | [PRD.md](./PRD.md)、[README](../README.md) |
| 开发原则 | 保留现有架构、渐进式演进、分阶段交付、每阶段可验证 |

> 本文件记录 TableX 从「多模型聊天工具」向「多人格圆桌 + 多 Agent 自主执行」平台演进的目标架构、分阶段任务、数据边界与实施规范。代码改动前必须先完成 Phase 0 审计，并经用户确认后再动手。

## 落地状态（2026-12-16）

| 阶段 | 状态 | 说明 |
|---|---|---|
| Phase 0 审计、稳定性与测试 | 已完成 | 基线测试与构建通过；审计报告见 PHASE0-AUDIT.md |
| Phase 1 Persona 独立人格系统 | 数据层完成 | 类型、Prompt Builder、存储 seam、Zustand store；Prompt 接入与 SQLite 表待桌面衔接 |
| Phase 2 圆桌 Runtime 升级 | 纯模块完成 | 观点、分歧、决策组装；事件接入现有 roundtable 流待衔接 |
| Phase 3 Agent Runtime 与任务编排 | 纯模块完成 | 状态机、依赖调度、环检测；异步执行器待衔接 |
| Phase 4 Tool Runtime | 协议层完成 | 注册表、分级权限、调用门禁；真实文件/命令后端待衔接 |
| Phase 5 Skill 系统 | 完成 | 注册表、版本/条件/工具约束、步骤规划器 |
| Phase 6 结果验证与交叉审查 | 完成 | 审查记录、严重级别、交付门禁 |
| Phase 7 知识管理与长期记忆 | 完成 | 分层记忆、TTL、标签查询；持久化表待衔接 |
| Phase 8 UI 与体验升级 | 状态层完成，页面待复核 | 运行时组合 store 已就绪；界面页面需在 Tauri WebView 桌面端实现与验证 |
| Phase 9 云同步与团队协作 | 后置未实现 | 路线图 P3，单机稳定后再启动；当前未引入云端架构 |

---

## 一、产品定位与最终愿景

### 1.1 产品定位

TableX 是一个基于多模型、多人格和多 Agent 协作的 AI 工作平台。

它不只是一个模型聚合器，也不只是一个多人聊天窗口。用户可以创建由不同 AI 人格组成的圆桌会议，让它们针对复杂问题独立思考、讨论、质疑、辩论并形成决策；随后将决策转化为执行任务，由 Agent 分工完成、互相检查，最终交付完整成果。

核心工作流程：

```text
思考 → 讨论 → 决策 → 分工 → 执行 → 验证 → 交付 → 沉淀
```

### 1.2 两大核心能力

**能力 A：多模型多人格圆桌**

核心目标：让不同人格真正表现出不同的思维方式，而不只是更换模型名称或角色提示词。

用户能够：

- 创建自定义 AI 人格；
- 为人格配置名称、头像、背景、性格和专业领域；
- 设置人格的思维方式、表达习惯和行为约束；
- 为人格选择底层模型；
- 让同一个模型扮演不同人格；
- 让不同模型共同扮演同一个人格；
- 在圆桌中自由组合人格；
- 让人格独立思考、互相质疑、交叉评审；
- 随时插话、指定成员发言、改变讨论方向；
- 将讨论结果收敛为结构化决策。

**能力 B：多 Agent 自主执行**

核心目标：让圆桌讨论不止停留在文字层面，而是能够真正完成任务。

用户能够：

- 将讨论结论转化为执行计划；
- 将计划拆解为多个子任务；
- 为子任务指定 Agent；
- 允许 Agent 自主选择已授权工具；
- 允许 Agent 将任务委派给其他 Agent；
- 查看任务执行过程和实时状态；
- 让不同 Agent 交叉检查执行成果；
- 在执行失败时重试、调整方案或请求用户介入；
- 最终汇总所有成果，形成可交付产物。

### 1.3 两者如何融合

圆桌和 Agent 执行不是两个互不相关的功能模块，它们形成一套完整工作流：

1. 用户提出目标；
2. 圆桌人格独立思考；
3. 不同人格提出方案并相互评审；
4. 主持人格形成决策；
5. 将决策转化为结构化任务计划；
6. Agent 接收任务并开始执行；
7. Agent 之间进行协作和结果验证；
8. 圆桌成员对关键成果进行复核；
9. 生成最终交付物；
10. 用户确认是否将经验沉淀为知识。

圆桌负责思考与决策，Agent 负责执行与验证。

---

## 二、现有项目基础与开发约束

### 2.1 现有技术架构

当前项目基于：React 19、TypeScript、Vite、Zustand、Tauri 2、Rust、SQLite、系统凭据库存储 API Key。

| 模块 | 主要职责 |
|---|---|
| `src/components` | 用户界面 |
| `src/stores` | Zustand 状态管理 |
| `src/services/roundtable.ts` | 圆桌执行引擎 |
| `src/services/providers` | 模型适配与请求分发 |
| `src/services/*Storage.ts` | 本地数据持久化 |
| `src-tauri/src` | Rust 桌面后端 |
| `src-tauri/assets/webchat-adapter.js` | 网页模型适配 |

现有能力包括：多服务商/多模型配置、自定义模型成员、API 与网页版双通道、圆桌房间、可配置议程、独立思考与交叉评审、私聊、圆桌追问与 @成员、白板与交付物、Token 与用量统计、SQLite 历史记录、WebView 网页模型接入。

### 2.2 必须遵守的开发原则

1. 不允许为了新架构直接推翻现有项目；
2. 不允许未经分析直接重写 `roundtable.ts`；
3. 不允许破坏现有模型配置、房间、历史记录和私聊数据；
4. 不允许将现有功能简单改名后宣称已经实现 Agent 能力；
5. 所有新增核心实体必须有明确的数据结构和生命周期；
6. 所有长时间运行的任务必须支持取消、错误处理和恢复策略；
7. 所有模型调用必须继续兼容现有 Provider 抽象；
8. 所有新增能力必须具有对应测试；
9. 涉及本地文件、终端、网络等操作时必须设置权限边界；
10. 不允许在未得到用户授权的情况下执行高风险操作。

### 2.3 开发前必须完成的代码审计

Agent 在修改代码之前，必须重新检查 `main` 分支的实际实现，重点检查：

- `useAppStore.ts`
- `useProviderStore.ts`
- `roundtable.ts`
- `providers/*`
- `roomStorage.ts`
- `agendaStorage.ts`
- `chatStorage.ts`
- `src-tauri/src/storage.rs`
- `src-tauri/src/providers.rs`
- `src-tauri/src/webchat.rs`

必须输出：现有功能清单、核心调用链、关键数据结构、现有测试覆盖、潜在 Bug、新旧架构兼容方案。

> 特别注意：现有代码中的模型成员、人格、房间成员和 Agent 不能混为一谈。

---

## 三、目标架构设计

最终架构建议演进为以下形式（不意味着必须一次性创建所有模块，优先独立服务、清晰接口和渐进式迁移）：

```text
TableX
│
├── Model Layer
│   ├── Provider
│   ├── Model Config
│   ├── API Transport
│   └── WebChat Transport
│
├── Persona Layer
│   ├── Persona Profile
│   ├── Personality
│   ├── Expertise
│   ├── Behavior Rules
│   ├── Communication Style
│   └── Persona Version
│
├── Agent Layer
│   ├── Agent Instance
│   ├── Model Binding
│   ├── Context Manager
│   ├── Tool Registry
│   ├── Skill Registry
│   └── Agent Runtime
│
├── Roundtable Layer
│   ├── Meeting Runtime
│   ├── Agenda
│   ├── Discussion
│   ├── Debate
│   ├── Review
│   └── Decision
│
├── Execution Layer
│   ├── Task Planner
│   ├── Task Scheduler
│   ├── Task Queue
│   ├── Delegation
│   ├── Execution Runtime
│   └── Result Evaluator
│
├── Tool Layer
│   ├── File Tools
│   ├── Search Tools
│   ├── Code Tools
│   ├── Terminal Tools
│   └── Custom Tools
│
└── Knowledge Layer
    ├── Meeting Records
    ├── Task Records
    ├── Deliverables
    ├── Knowledge Base
    └── Search / Retrieval
```

---

## 四、分阶段开发任务

### Phase 0：项目审计与基础修复（P0）

**目标**：确保现有系统可靠，为后续架构升级提供稳定基础。

**任务**

- **0.1 完整代码审计**：梳理核心组件与服务；确认实际数据存储路径；梳理圆桌执行状态；梳理 API 与网页版调用链；检查取消、超时、重试和异常处理；检查 SQLite 与 localStorage 的数据一致性。
- **0.2 修复已发现问题**：重点检查 Provider 队列是否支持自定义成员 ID；队列取消后是否正确释放；多任务调用同一模型是否串流；圆桌停止后是否继续写入事件；房间切换时旧任务事件是否污染新房间；应用重启后运行记录能否正确恢复。
- **0.3 增强测试**：自定义 Provider 并发测试、AbortSignal 取消测试、圆桌停止测试、多房间切换测试、私聊与圆桌同时调用测试、存储失败测试、运行恢复测试。

**交付标准**：原有功能正常；核心测试通过；不破坏现有用户数据；输出项目审计报告。

### Phase 1：Persona 独立人格系统（P0）

**目标**：将人格从固定 Prompt 字符串升级为独立、可管理、可复用的实体。

**1.1 Persona 数据结构**

```ts
interface Persona {
  id: string
  name: string
  avatar?: string
  description: string
  background: string
  personality: string[]
  expertise: string[]
  thinkingStyle: string
  communicationStyle: string
  behaviorRules: string[]
  constraints: string[]
  systemPrompt?: string
  version: number
  createdAt: number
  updatedAt: number
}
```

可根据实际实现补充字段，但必须避免将人格所有信息塞进一个不可维护的 Prompt 字符串。

**1.2 模型与人格解耦**

```ts
interface AgentMember {
  id: string
  personaId: string
  modelId: string
  role: 'host' | 'member'
  enabled: boolean
}
```

核心原则：Persona 不直接依赖具体模型；Model 不直接决定人格；AgentMember 表示一次实际的角色实例；同一模型可以创建多个不同人格实例；同一人格可以更换底层模型。

示例绑定：

```text
GPT-Model
├── 严谨的技术架构师
├── 激进的产品经理
└── 怀疑主义审计师
Claude-Model
├── 温和的主持人
└── 深度研究员
```

**1.3 人格管理界面**：创建、编辑、删除、复制、导入导出人格；人格预览；选择底层模型；测试人格表现。

**1.4 Prompt 构建器**：独立组装基础系统规则 + 人格描述 + 专业领域 + 行为约束 + 当前任务 + 当前议程 + 圆桌上下文 = 最终 System Prompt；各部分独立管理，避免 Prompt 逻辑散落在多个业务模块。

**交付标准**：Persona 独立持久化；模型和人格可自由组合；现有成员平滑迁移；现有圆桌功能不受影响；不同人格在相同模型下能表现出可观察的行为差异。

### Phase 2：圆桌 Runtime 升级（P0）

**目标**：从固定议程执行器升级为支持人格协作的会议引擎。

**2.1 保留现有议程机制**：现有 Agenda 继续保留；新增自由讨论、独立思考、交叉评审、辩论模式、主持人收敛、用户自定义议程等会议模式。

**2.2 新增讨论事件模型**

```ts
type MeetingEvent =
  | { type: 'member_started'; memberId: string }
  | { type: 'member_message'; memberId: string; content: string }
  | { type: 'member_question'; memberId: string; targetId: string }
  | { type: 'member_challenge'; memberId: string; targetId: string }
  | { type: 'decision_proposed'; content: string }
  | { type: 'decision_accepted'; decisionId: string }
  | { type: 'meeting_completed' }
  | { type: 'meeting_failed'; error: string }
```

事件类型可扩展，但必须保持统一数据结构。

**2.3 观点与分歧管理**

```ts
interface DiscussionPosition {
  id: string
  memberId: string
  topic: string
  position: string
  evidence: string[]
  confidence?: number
}

interface Disagreement {
  id: string
  topic: string
  positions: string[]
  status: 'open' | 'resolved' | 'unresolved'
  resolution?: string
}
```

目标：识别不同人格观点与依据；识别相互矛盾的结论；允许成员主动质疑；记录分歧解决过程；对无法解决的问题保留不确定性。

**2.4 主持人决策**

```ts
interface MeetingDecision {
  id: string
  summary: string
  acceptedPositions: string[]
  rejectedPositions: string[]
  unresolvedIssues: string[]
  actionItems: string[]
}
```

不能为追求共识而强迫所有成员意见一致。

**交付标准**：现有议程仍可运行；人格独立思考正常；支持观点和分歧记录；支持结构化会议决策；用户可中途介入；会议可以停止、恢复和继续。

### Phase 3：Agent Runtime 与任务编排（P0）

**目标**：建立真正的任务执行系统。

**3.1 Agent 实体**

```ts
interface Agent {
  id: string
  memberId: string
  status: 'idle' | 'running' | 'waiting' | 'completed' | 'failed'
  capabilities: string[]
}
```

Agent 代表具备具体执行能力的运行实例，不等同于 Persona。

**3.2 Task 数据结构**

```ts
interface AgentTask {
  id: string
  title: string
  description: string
  parentTaskId?: string
  assignedAgentId?: string
  dependencies: string[]
  status:
    | 'pending'
    | 'ready'
    | 'running'
    | 'waiting'
    | 'completed'
    | 'failed'
    | 'cancelled'
  result?: string
  error?: string
  createdAt: number
  updatedAt: number
}
```

**3.3 Task Planner**：主持人格或专门规划 Agent 将会议决策转化为任务树；每个任务具备明确目标、输入、预期输出、执行者、依赖关系、验收标准。

**3.4 Task Scheduler**：检查任务依赖；调度可执行任务；控制并发；管理失败任务；处理重试；记录执行进度；支持取消；恢复未完成任务。第一版先实现稳定、可观察、可恢复的任务调度，不做复杂自主规划算法。

**3.5 Agent Delegation**：Agent 可申请将子任务交给其他 Agent；委派必须通过结构化接口完成，而不是仅在文本里写“请让另一个成员帮忙”。

**交付标准**：能创建任务树；能分配任务；能处理依赖关系；能调度多个 Agent；能记录每个 Agent 的输入与输出；能恢复中断任务；能查看执行状态。

### Phase 4：Tool Runtime 工具执行系统（P1）

**目标**：让 Agent 从只能生成文字升级为能够执行真实操作。

**4.1 Tool Registry**

```ts
interface ToolDefinition {
  id: string
  name: string
  description: string
  inputSchema: object
  permission: 'read' | 'write' | 'execute' | 'network'
}
```

**4.2 第一批工具**

- 只读工具：读取指定文件、获取文件列表、搜索文件内容、读取项目结构、查询本地任务记录；
- 受控写入工具：创建文件、编辑文件、生成报告、修改指定项目文件、输出结构化数据；
- 执行工具：执行指定命令、运行测试、执行构建、获取执行结果。

**4.3 安全机制**：用户授权、工具权限控制、文件访问范围限制、命令执行白名单或审批策略、敏感信息保护、工具执行日志、超时控制、取消执行、错误恢复。禁止 Agent 默认获得任意文件和任意命令执行权限。

**4.4 工具调用协议**

```ts
interface ToolCall {
  id: string
  toolId: string
  arguments: Record<string, unknown>
}

interface ToolResult {
  callId: string
  success: boolean
  output?: unknown
  error?: string
}
```

**交付标准**：Agent 可识别需要工具的任务；可提出工具调用；可执行已授权工具；可读取执行结果；可根据结果继续工作；未授权操作必须等待用户批准。

### Phase 5：Skill 系统（P1）

**目标**：让 Agent 复用特定领域的工作方法。Skill 与 Tool 不同：Tool 是执行能力，Skill 是完成一类工作的流程和知识。

第一批建议：代码审查、文献阅读、技术调研、产品需求分析、方案评估、数据分析、文档撰写。

Skill 必须支持：名称和描述、使用条件、执行步骤、所需工具、输入输出规范、版本管理、启用和停用。不要把所有 Skill 写死在 Agent Runtime 中。

### Phase 6：执行验证与成果交付（P1）

**目标**：确保 Agent 不只是完成任务，还能证明结果满足要求。

- **6.1 Result Evaluator**：每个任务必须有验收标准（如代码任务：文件是否生成、是否通过编译、是否通过测试、是否满足约定接口、是否存在明显错误）。
- **6.2 交叉审查**：执行 Agent 完成后由另一个人格审查；发现问题返回修改，否则任务通过。
- **6.3 交付物管理**：保留现有 Deliverable 机制并逐步扩展 Markdown 文档、代码文件、项目文件、数据表格、图片、执行日志、测试报告、最终总结；交付物需与任务、会议和 Agent 关联。

### Phase 7：知识管理与长期记忆（P2）

**目标**：让 TableX 不再每次从零开始工作。

- **7.1 Persona 记忆**：人格自身的稳定配置和经用户确认的经验；
- **7.2 项目记忆**：某个项目的背景、决策、技术约束和历史成果；
- **7.3 全局知识库**：用户主动沉淀的知识和可复用资料。

注意：不要默认把所有历史聊天塞进 Prompt；记忆必须可查看和管理；重要决策保留来源；知识检索结果提供引用；不同项目之间隔离。第一阶段可用 SQLite 全文搜索，之后再考虑向量检索。

### Phase 8：UI 与产品体验升级（P1–P2，随前面阶段同步推进）

**目标**：让用户清晰理解圆桌讨论和 Agent 执行过程。

主要页面：工作空间、圆桌会议、Persona 人格中心、Agent 管理、任务执行中心、Tool 管理、Skill 管理、知识库、历史记录、系统设置。

- **圆桌页面**：人格头像与身份、当前发言成员、每个成员观点、分歧和共识、当前会议阶段、会议决策、用户插话入口。
- **Agent 执行页面**：任务树、Agent 分配、实时运行状态、工具调用过程、任务依赖、执行日志、审查结果、最终交付物。

不要让圆桌和执行中心变成两个独立产品；用户应能从一场圆桌会议直接进入执行阶段，并随时返回讨论。

### Phase 9：云同步与团队协作（P3）

单机版本稳定之后再考虑：人格配置同步、Skill 同步、知识库同步、多设备同步、团队共享人格、团队共享任务、多人参与圆桌、云端 Agent 执行。此阶段不应提前引入复杂云端架构，避免影响当前桌面端开发效率。

---

## 五、建议开发顺序与阶段验收

| 阶段 | 目标 | 优先级 |
|---|---|---|
| Phase 0 | 审计、稳定性与测试 | P0 |
| Phase 1 | Persona 独立人格系统 | P0 |
| Phase 2 | 圆桌 Runtime 升级 | P0 |
| Phase 3 | Agent Runtime 与任务编排 | P0 |
| Phase 4 | Tool Runtime | P1 |
| Phase 5 | Skill 系统 | P1 |
| Phase 6 | 结果验证与交付 | P1 |
| Phase 7 | 知识管理 | P2 |
| Phase 8 | UI 体验升级 | P1–P2 |
| Phase 9 | 云同步与团队协作 | P3 |

Phase 8 的必要 UI 应随核心能力同步实现，不必等所有后端功能完成后才开始。

---

## 六、核心数据设计原则

必须区分以下实体：

| 实体 | 含义 |
|---|---|
| Model | 底层模型及其 Provider 配置 |
| Persona | 人格设定与行为规范 |
| AgentMember | 某个人格在圆桌中的成员实例 |
| Agent | 执行任务的运行实例 |
| Room | 工作空间或圆桌房间 |
| Meeting | 一次会议 |
| Agenda | 会议议程 |
| Decision | 会议决策 |
| Task | 执行任务 |
| Tool | 可调用的工具 |
| Skill | 可复用的工作流程 |
| Deliverable | 最终交付物 |
| Knowledge | 可长期检索的知识 |

> 特别强调：**Model ≠ Persona ≠ AgentMember ≠ Agent**。这是未来架构最重要的边界。

---

## 七、非功能性要求

所有阶段都必须考虑：

- **稳定性**：运行状态可追踪；长任务可取消；错误可定位；支持中断恢复；避免重复执行造成副作用。
- **性能**：流式内容及时更新；不阻塞 UI；限制模型调用并发；控制上下文长度；避免重复读写大量历史数据。
- **安全**：API Key 安全存储；工具权限最小化；本地文件操作可审计；命令执行需要授权；敏感数据不能随意传给第三方模型。
- **可维护性**：业务模块独立；类型定义清晰；Provider 与 Agent Runtime 解耦；测试覆盖核心业务；数据库升级必须提供迁移；避免在 Zustand Store 中塞入所有业务逻辑。

---

## 八、AI Coding Agent 工作规范

### 8.1 开始任务前

每个 Agent 必须：阅读项目相关源码；阅读本任务书对应阶段；明确当前已有实现；明确需要修改的文件；输出实施计划；标明兼容性风险。不得直接根据任务书中的示例代码推断现有实现。

### 8.2 实施过程中

每次只实施一个明确子任务；不随意修改无关模块；不重写已经稳定的业务代码；不随意更换技术栈；不删除原有功能；新增接口必须考虑旧调用方；不允许使用大量临时 Mock 冒充真实功能。

### 8.3 完成任务后

必须提交：修改文件列表、实现内容说明、数据结构变更、API 或接口变更、测试结果、尚未解决的问题、后续依赖事项。只有通过测试且不破坏旧功能，才可以认为任务完成。

### 8.4 Git 规范

开始前确认当前分支和工作区状态；不擅自覆盖用户已有改动；每个阶段使用独立分支或独立提交；不允许未经授权直接推送 main；不允许未经授权执行破坏性数据库迁移。

---

## 九、最终验收场景

**场景一：多人格圆桌**。用户创建主持人、技术架构师、产品经理、怀疑主义审计师、执行规划师，底层模型任意组合；提出复杂问题后，系统让人格独立分析、发表观点、互相质疑、发现分歧、提出证据、形成决策、输出结构化会议结果。

**场景二：会议转执行**。用户要求“根据刚才讨论的方案，开始实施”；系统将决策转成任务、创建任务依赖、分配 Agent、执行可授权工具、记录进度、处理失败、让其他 Agent 检查成果、生成最终交付物。

**场景三：中途介入**。执行期间用户发现方向有问题；系统暂停相关任务、将问题交回圆桌重新讨论、更新决策、调整任务计划、继续执行。

**场景四：跨会话恢复**。关闭应用后重新打开；系统恢复房间、查看历史会议、查看任务状态、查看执行日志、恢复符合安全条件的未完成任务、避免重复执行已经成功的操作。

**场景五：成果沉淀**。任务完成后，用户可将人格配置、会议决策、执行方案、任务成果、技术文档保存为可复用的项目知识。

---

## 十、第一阶段立即执行任务

不要一次性实现整份路线图。当前只允许从 Phase 0 开始：

1. 读取当前 main 分支完整项目结构；
2. 审计现有圆桌、Provider、存储和状态管理；
3. 检查自定义模型队列问题；
4. 检查房间切换和运行取消；
5. 输出真实架构图；
6. 输出现有能力与目标架构差距；
7. 提出最小改动修复方案；
8. 等待用户确认后再修改代码。

Phase 0 完成后，再进入 Persona 系统。

---

## 十一、核心设计原则

TableX 的竞争力不应该是接入了多少个模型，也不应该是拥有多少个 AI Agent。真正的竞争力是：让不同人格拥有独立的思考方式，让它们通过圆桌形成高质量决策，再让 Agent 将决策转化为真实成果。

模型是能力来源，人格是思维与行为方式，圆桌是协作空间，Agent 是执行主体，工具是执行能力，知识是长期积累。这六者共同构成 TableX。

最终目标：让 TableX 从一个多模型聊天工具，进化为一个能够思考、讨论、决策、执行、验证和持续积累的 AI 协作工作平台。

---

## 附录 A：路线图评审意见（参考）

### A.1 与现有实现的衔接判断

- 现有代码已具备圆桌引擎（`roundtable.ts`）、Provider 适配、SQLite 持久化、私聊与用量账本；路线图的 Phase 0 审计正好对应这些模块，方向与现状吻合。
- 当前成员概念绑定在模型配置上，尚未独立出 Persona；Phase 1 的解耦是后续 Agent 层的前提，顺序合理。
- 数据层需在新增 Persona / Agent / Task / Decision 等实体前先确定 SQLite 迁移策略，避免破坏现有房间与会话历史。

### A.2 重点风险

- **概念混淆风险**：Model、Persona、AgentMember、Agent 四层边界是全文最关键约束，需在类型定义和命名上先固定，再谈界面与运行时。
- **长任务可靠性**：取消、中断恢复、重复执行副作用、并发限制需在 Phase 0 先打基础，否则 Phase 3 任务编排会在旧问题上叠加新复杂度。
- **工具执行安全**：文件写入、命令执行属于高风险能力，权限审批、白名单、执行日志和范围限制应先于工具数量扩展落地。
- **范围控制**：Phase 9 云协作明确后置是正确取舍；Phase 7 记忆与 Phase 5 Skill 都应保持轻量起步，避免过早引入向量数据库或复杂知识库框架。
- **数据迁移**：现有 localStorage（浏览器调试模式）与 SQLite（桌面端）双存储路径，新增实体时需明确各自范围与迁移规则。

### A.3 建议补充确认的事项

- 现有 Provider 队列的并发模型（每 Provider 单请求）在 Agent 多任务并发下是否需要扩展；
- 网页版聊天会话能否承载工具调用，或工具执行仅限定 API 模式；
- 交付物、任务、会议之间的关联表结构；
- 各阶段验收对应的测试用例清单（可沿用 Vitest 现有体系）。
