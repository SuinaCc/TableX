# TableX 产品需求文档（PRD）

| 项目 | 内容 |
|---|---|
| 文档版本 | v0.21.0 |
| 日期 | 2026-12-16 |
| 状态 | P1/P2 已实现；P3.0 真实私聊已实现；P3.1 Tauri 桌面壳、系统钥匙串、Rust provider 代理与 SQLite 会话已实现并完成本机验证；P4.0 真实用量账本已实现；P4.1 真实圆桌编排、任务编辑与运行落库已实现并完成本机验证；v0.7.1 完成透明圆角窗口与 Liquid Glass 视觉升级；v0.7.2 清理界面冗余说明文案，并校正 P5 为网页版聊天接入；v0.8.0 实现 P5.0 网页版聊天接入（内嵌网页窗口 + Rust 轮询桥接，私聊与圆桌均可使用）；v0.8.1 实现圆桌追问；v0.9.0 完成可靠性与交付体验；v0.10.0 实现多圆桌；v0.11.0 补齐圆桌重命名、删除与排序；v0.12.0 扩展 18 个内置服务商与自定义配置、修复控制台窗口、更新 iOS 26 风格图标与安装程序品牌图；v0.12.1 支持在设置页添加常用模型、移除界面阶段标记与标题栏副标题、统一应用内图标、修复网页版窗口关闭；v0.12.2 让「添加模型」在收起的成员卡片上直接可见；v0.13.0 改为模型库（新增任意厂商模型并绑定成员，网页版设置移入模型表单）；v0.13.1 全套图标与安装程序品牌图替换为 RoundtableX 新图标；v0.14.0 移除「使用成员」绑定（添加模型即新增成员）、圆桌按成员动态运行、自定义下拉框、网页版登录主按钮、开机自启与 GitHub Release 更新检查、默认模型更新到 2026-12；v0.15.0 圆桌成员邀请制与按房间持久化、成员管理集中到检查器、发起独立私聊、全模型网页版聊天与通用适配引擎、网页版不计费，修复自定义成员 id 校验并提速打包；v0.16.0 追问改为多成员链式回复（主持人先回应、被@成员依次作答、回复内@可继续接力并防重复）、交付物卡片改为单列大字号并强化标题与 Markdown 排版可读性；v0.17.0 圆桌启动改为用户首句发言触发（移除 idle 开始按钮，首句与目标融合进入第 1 轮）；v0.18.0 交付轮预留 20% 预算保证必有交付物、网页版超长 prompt 长度封顶压缩以稳定锚点、网页版失败时提示可回退 API 模式（会产生费用）；v0.19.0 可配置议程：每轮标题/指令/发言者（主持人/全体/指定成员）可编辑，轮数 2-8 可增删，按房间持久化；模板（方案评审/代码评审/阅读拆解/自定义）绑定议程预设并在创建房间时套用；检查器内置议程编辑器；v0.20.0 修复圆桌网页版超长 prompt 因生成标志残留导致的响应超时：已流式收到的回复不再因后端收尾错误被丢弃，完成判定增加文本稳定兜底，适配器过滤禁用的停止按钮；v0.21.0 按视觉设计规范完成 UI 重构：Phase 1 松绿/暖灰白 Editorial 视觉基线与 token 分层；Phase 2 圆桌主舞台接入结构化 Timeline（复用真实富组件、专家状态条、会议头部、工具活动收敛）；Phase 3 检查器新增会议概览默认页，按目标/阶段/结论/观点/分歧/风险/待办分层展示真实数据并可定位时间线；Phase 4 新建圆桌增加专家阵容预览；Phase 5 reduced-motion、焦点态与窄屏适配。全程不伪造事件、观点、分歧与决策 |
| 产品名 | **TableX** |
| 功能名 | **圆桌** |
| 首发平台 | Windows 优先，macOS 后续适配 |
| P1 形态 | React + Vite 浏览器可点击原型（按 Tauri 目录结构组织） |
| 目标用户 | 单人本地使用 |

---

## 1. 产品概述

### 1.1 一句话

把多个 AI 拉进一个群，像 QQ 群一样 @、插话、看它们讨论；也可以单独私聊。下发一个任务，让它们自己分工、评审、收敛，最后交付一个能拿走的结果。

### 1.2 背景与问题

现有 AI 对话产品大多是「一个模型 + 一个对话框」。当问题复杂时，用户需要自己反复切换模型、复制上下文、比较答案、手工汇总。Grok Bot 一类产品验证了「多 AI 协作」的需求，但它们通常是云端、单厂商、自主黑盒，用户既无法选择模型，也不放心把账号权限交出去。

TableX 的切口是：

- **跨厂商**：Claude、GPT、Gemini、DeepSeek、本地模型在同一张桌上。
- **本地优先**：密钥、聊天记录、网页登录态留在本机。
- **透明可控**：谁发言、为什么发言、花了多少、什么时候停，全部可见可干预。
- **交付导向**：讨论不是表演，最终要产出一份可导出的结果。

### 1.3 产品目标

| 阶段 | 目标 |
|---|---|
| P1 | 用可点击原型验证「圆桌 + 任务」的核心体验和 Liquid Glass 视觉方向 |
| P2 | 根据评审意见完成视觉/交互定稿 |
| P3.0 | 真实 provider 接入，私聊流式可用（浏览器先行） |
| P3.1 | Tauri 壳、系统钥匙串、Rust 侧 provider 代理与安装包 |
| P4 | 任务流水线、真实圆桌编排、预算与事件日志（**已实现**） |
| P5 | 网页版聊天接入：在应用内使用 ChatGPT / Claude / Gemini 的网页会话，复用免费或订阅额度（P5.0 **已实现**，仅桌面端） |

### 1.4 范围边界（截至 v0.12.2）

- 不做账号、登录、云同步、多人协作。
- 圆桌为动态列表：内置产品评审 / 代码评审 / 读书会，可新建自定义房间；每个房间独立保存任务、运行、白板、交付物与历史。支持重命名、删除与拖拽排序；删除会一并清理该房间的任务、运行与交付物，至少保留一个圆桌。
- 私聊与圆桌都已接入真实模型；圆桌由主持人串行调度，三家都需配置完成才能开始。
- 已移除剧本、示例对话与预置交付物：应用内所有对话、白板、交付物与运行记录都来自真实模型调用。内置圆桌只提供通用任务模板。
- 不自建网页聊天界面；P5 是接入各家的网页版聊天，不是把 TableX 做成网页聊天。网页模式下 TableX 只在独立的网页窗口中驱动输入框并读取回复，登录态、Cookie 与页面内容仍归浏览器配置所有。
- 圆桌交付后支持连续追问：未点名时沿用上一次回答者，首次默认 Claude；可用 `@GPT` / `@Gemini` / `@Claude` 切换。追问按多轮上下文累积，但仍不会自主发起讨论或重新生成交付物。
- 每个 provider 同一时刻只跑一个请求（私聊、圆桌、追问共用），避免同一网页会话或 API 配额被并发驱动。
- 网页版聊天仅在桌面端可用，依赖各站点现有 DOM；设置页提供输入框健康检测，但站点改版仍可能使适配失效。API 模式仍是主链路。附件、语音、MCP、插件市场暂不做。
- Tauri 桌面壳已接通；密钥、流式请求与会话持久化均在 Rust 侧，Windows 安装包由 NSIS 配置产出。
- 不追求像素级复刻 Apple，而是提取 Liquid Glass 的材质逻辑，做适合桌面生产力工具的克制版本。

---

## 2. 已确认决策

| # | 决策 | 结论 |
|---|---|---|
| D1 | 产品形态 | 单人本地，无服务端 |
| D2 | 首发平台 | Windows 优先，代码保持跨平台 |
| D3 | 第一版交付 | UI 原型优先 |
| D4 | 原型范围 | 圆桌 + 任务主流程；私聊/设置做基础壳 |
| D5 | 玻璃强度 | 克制版：玻璃集中在外壳和浮层，消息区保持可读 |
| D6 | 原型载体 | 真实前端骨架（React + Vite + mock），不写一次性代码 |
| D7 | 演示场景 | 产品方案评审：AI 笔记应用 |
| D8 | 圆桌成员 | 跨厂商三人组：Claude 主持/产品、GPT 设计/体验、Gemini 技术/风险 |
| D9 | 主题 | 跟随系统，深浅双 token，先打磨深色 |
| D10 | 交互真实度 | 剧本播放，可暂停/继续/下一步/重播 |
| D11 | 界面语言 | 中文优先，品牌名保留英文，文案按 i18n key 组织 |
| D12 | 产品命名 | TableX 为品牌，「圆桌」为房间/功能名 |
| D13 | 强调色 | 系统蓝 `#0A84FF` |
| D14 | 工具链 | Rust stable（MSVC）+ Visual Studio Build Tools 2022（C++ 桌面开发 / Windows SDK）+ WebView2；Tauri v2 CLI |
| D15 | 下一步 | 多圆桌与房间管理已实现；下一步评估真实站点选择器的维护与登录/SSO 兼容，以及交付物的 Word 导出 |
| D16 | Provider 协议 | Claude / GPT / Gemini 统一由 Rust `reqwest` + SSE 直连；浏览器调试模式保留 SDK / fetch 适配器 |
| D17 | 密钥存储 | 桌面端存入 Windows 凭据管理器，前端只保留是否已配置与末四位；浏览器调试模式仍用 `localStorage` 并明示风险 |

---

## 3. 用户与场景

### 3.1 目标用户

**P1 主用户：你自己（高级用户 / 独立开发者 / 产品 builder）**

- 同时使用多家模型，已有 API Key。
- 关心数据隐私和成本，不愿把账号交给云端 agent。
- 需要 AI 帮做方案评审、代码评审、决策分析、资料整理。
- 对界面质感敏感，愿意为「好用 + 好看」买单。

**后续可扩展：**

- 独立开发者：代码评审、架构讨论、技术选型。
- 产品/设计：方案脑暴、竞品分析、评审。
- 研究者/学生：文献讨论、多视角辩论、学习笔记。

### 3.2 核心场景

1. **私聊**：快速问一个模型，流式回答，保留历史。
2. **圆桌**：多个 AI 围绕一个话题讨论，你围观或主持。
3. **任务**：下发目标，AI 自动分工、互评、收敛，产出交付物。
4. **网页版聊天（P5）**：直接使用 ChatGPT / Claude / Gemini 网页版里的对话能力，复用其免费或订阅额度，而不是只依赖按量计费的 API。

### 3.3 用户故事

- 作为用户，我想把 Claude、GPT、Gemini 拉进同一个房间，让它们针对我的产品方案给出不同视角。
- 作为用户，我想在它们讨论时随时插话，而不是等它们说完。
- 作为用户，我想看到「谁在发言、为什么选它、花了多少 token」，而不是一个黑盒。
- 作为用户，我想在讨论结束后拿到一份 Markdown 方案，直接放进我的文档里。
- 作为用户，我想单独找某个 AI 追问，不打扰整个圆桌。

---

## 4. 产品原则

1. **本地优先**：密钥、记录、登录态默认不出本机。
2. **API 是一等公民，网页是增强**：网页版聊天接入随时可能失效，不能成为主链路。
3. **讨论为交付服务**：每个圆桌最终要有一个结果，不做无休止的闲聊。
4. **人始终在环**：随时插话、暂停、点名、改白板、中止任务。
5. **透明可控**：发言调度、预算、决策理由可查看、可回放。
6. **视觉是产品，性能是视觉的一部分**：玻璃效果不能以掉帧和可读性为代价。

---

## 5. 信息架构

### 5.1 导航结构

```
应用窗口
├── 标题栏（品牌 / 面包屑 / 主题 / 设置）
├── 侧边栏
│   ├── 搜索
│   ├── 私聊（Claude / GPT / Gemini）
│   ├── 圆桌（动态列表：产品评审 / 代码评审 / 读书会 / 自定义）
│   ├── 新建圆桌
│   └── 用量 / 本地优先 / 用户
├── 主区域
│   ├── 圆桌视图（P1 主场景）
│   │   ├── 房间头部（标题 / 状态 / 成员 / 播放控制）
│   │   ├── 任务卡
│   │   ├── 消息流（阶段 / 主持人决策 / 白板事件 / 发言 / 交付物）
│   │   └── 输入区
│   └── 私聊视图（P1 基础壳）
└── 右侧检查器（圆桌时显示）
    ├── 任务
    ├── 白板
    └── 交付物
```

### 5.2 页面清单

| 页面/区域 | 当前状态 | 说明 |
|---|---|---|
| 圆桌视图 | **真实可用（P4.1）** | 4 轮真实编排、流式发言、预算停止、任务编辑、运行恢复 |
| 私聊视图 | **真实可用（P3.0）** | 直连 Claude / GPT / Gemini，流式回复、停止、错误恢复、用量 |
| 设置面板 | **模型设置可用（P3.0）** | 主题、透明度、动效；API Key / 模型 / Base URL / 连接测试 |
| 交付物 | 完整 | 应用内卡片 + 导出 Markdown |
| 新建圆桌 | **可用（v0.10.0）** | 填名称、目标与可选交付物；创建后写入 `rooms` 并切换到新房间 |
| 搜索 | 基础 | 过滤侧边栏会话/圆桌 |
| 命令面板 | 完整 | `Ctrl/⌘ K`，见 15.4 |

---

## 6. 核心流程

### 6.1 圆桌任务流程（P4.1 真实编排）

```
进入圆桌
  → 看到任务卡与 3 位成员
  → 点击「开始圆桌」
  → 主持人确认目标与约束
  → 三位成员并行初稿（互相不可见）
  → 交叉评审，出现真实分歧
  → 你可随时插话，内容带入后续轮次
  → 主持人收敛，形成决策
  → 生成交付物卡片
  → 导出 Markdown / HTML / PDF
```

### 6.2 私聊流程（P3.0 真实）

```
点击私聊
  → 已配置：顶部显示模型与「已连接」，输入框可用
  → 发送消息：立即上屏，AI 气泡进入流式状态（思考 / 增量文本 / 光标）
  → 回复完成：显示 Token 用量，侧边栏预览同步更新
  → 可随时「停止」：保留已经生成的部分内容
  → 鉴权 / 限流 / 网络 / 空响应失败：错误气泡 + 检查设置入口
未配置
  → 顶部连接提示 +「配置模型」
  → 设置中填入 API Key、模型、Base URL，可先「测试连接」
  → 保存后回到私聊即可对话
```

### 6.3 运行控制（P4.1）

- 点击「开始圆桌」或按 Space 启动真实运行；运行中按钮变为「停止」。
- 阶段分隔、主持人决策、白板更新、预算增长都来自模型输出。
- 你可以随时在输入框插话，内容会带入后续轮次。
- 完成后：交付物卡片出现在消息流，右侧检查器自动切到「交付物」。
- P1 的剧本播放、暂停/继续、下一步与倍速已移除。

---

## 7. 功能规格

### 7.1 标题栏（F-01）

- 高度 52px，玻璃材质，底部 1px 分隔线。
- 最右：Windows 风格「最小化 / 最大化 / 关闭」按钮（桌面版；浏览器预览不显示）。
- 品牌：渐变圆桌图标 + `TableX` 字标 + 细体 `圆桌` 标签。
- 中央：面包屑，如 `圆桌 / 产品评审`。
- 右侧：主题切换（跟随系统/浅色/深色循环）、设置。
- 预留 `data-tauri-drag-region`，方便后续接 Tauri。

### 7.2 侧边栏（F-02）

- 宽度 280px，玻璃背景，右侧分隔线。
- 搜索框：按名称/副标题过滤，实时生效。
- 「私聊」分组：Claude / GPT / Gemini，显示最后一条消息摘要与时间。
- 「圆桌」分组：产品评审（进行中）、代码评审（等待）、读书会（空闲）。
- 当前项高亮：玻璃底 + 细边框 + 左侧 2px 强调条。
- 底部：
  - 「新建圆桌」按钮（P1 点击提示 P2 开放）。
  - 用量卡：本月估算花费、模型数量、本地优先徽标。
  - 用户行：本地账户，不显示真实姓名/邮箱。

### 7.3 房间头部与成员（F-03）

- 标题：`产品评审`，副标题：`AI 笔记应用 · 首版方案`。
- 状态胶囊：`讨论中 · 第 2 轮` / `已暂停` / `已交付`，带脉冲圆点。
- 成员条：头像、名字、角色（主持/产品、设计/体验、技术/风险）。
  - 正在输入的成员有蓝色光环脉冲。
  - 并行初稿时三位同时高亮。
- 控制：
  - 主按钮：播放/暂停。
  - 次级：下一步、重播、1x/2x。
  - 右侧：检查器开关。
- 成员条末尾：「+ 邀请」按钮（P1 提示 P2 开放）。

### 7.4 任务卡（F-04）

- 位于消息流顶部，玻璃卡片，左侧渐变图标。
- 内容：任务标题、目标一句话、交付物类型、约束数量。
- 右侧：「查看任务」打开检查器「任务」页。
- 任务卡不随滚动消失（位于滚动区顶部，非 sticky）。

### 7.5 消息流（F-05）

支持以下行类型：

| 类型 | 视觉 |
|---|---|
| 阶段分隔 | 左右细线 + 中间「第 1 轮 · 独立初稿」 |
| 主持人决策 | 居中胶囊，Sparkles 图标，蓝色微底 |
| 白板更新 | 虚线卡片，分类胶囊 + 文本，点击打开白板页 |
| AI 发言 | 左对齐，头像 + 名字/模型/角色 + 玻璃气泡 |
| 用户发言 | 右对齐，蓝色渐变气泡，白字 |
| 交付物 | 渐变边框大卡片，标题 + 摘要 + 操作 |
| 正在输入 | 头像堆叠 + 「3 位成员正在并行起草…」+ 三点动画 |

- AI 气泡最大宽度 78%，消息流最大宽度 920px。
- 发言 hover 显示复制按钮；复制成功 toast。
- 新消息自动滚动到底部；用户手动上滚时不强制（P1 简化：仍然自动滚到底部）。
- Markdown 支持：段落、粗体、列表、行内代码、链接。

### 7.6 输入区（F-06）

- 玻璃输入条，最大宽度 920px，居中。
- 自动增高，最多 4 行。
- 左侧：@ 提及按钮（弹出成员菜单，插入 `@名字 `）、附件按钮（P1 提示后续支持）。
- 右侧：发送按钮，空内容禁用。
- 快捷键：Enter 发送，Shift+Enter 换行，Esc 关闭提及菜单。
- 占位文案随状态变化：
  - 未开始：`先点击开始圆桌；也可以留下补充要求…`
  - 运行中：`圆桌进行中，输入会作为插话带入后续轮次…`
  - 已结束：`讨论已结束，可以追问；用 @ 指定成员…`
- 圆桌结束后（交付 / 停止 / 出错），输入会作为追问直接发给成员：默认主持人 Claude，`@GPT` / `@Gemini` / `@Claude` 可指定回答者；回复流式进入对话，发送按钮切换为停止。
- 底部只保留快捷键提示，不再显示演示徽标。

### 7.7 右侧检查器（F-07）

宽度 340px，玻璃背景，顶部三个 Tab：

**任务**
- 目标、交付物、约束列表。
- 阶段进度：4 个阶段，已完成/进行中/待开始。
- 预算：已用 token / 总预算、进度条、估算费用。
- 成员列表：头像、角色、模型。
- 「本地优先」说明。

**白板**
- 分类：目标 / 约束 / 决策 / 分歧 / 待办。
- 每条：分类胶囊、文本、作者、时间。
- 点击白板事件可跳转到此页。
- 页脚说明：白板由主持人维护，你随时可以修改。

**交付物**
- 未生成：空状态「讨论结束后，这里会生成可导出的交付物」。
- 已生成：完整方案卡片 + 导出 Markdown + 复制。

- 未读徽标：白板有新条目、交付物生成时，对应 Tab 显示小圆点。
- 窄屏（<1180px）时覆盖在主区域右侧，带阴影。

### 7.8 设置面板（F-08）

- 居中玻璃弹窗，宽 560px，带模糊遮罩。
- 外观：
  - 主题：跟随系统 / 浅色 / 深色（三选一）。
  - 减少透明度：开关，开启后玻璃变为不透明材质。
  - 减少动态效果：开关，遵循系统 `prefers-reduced-motion`，也可手动开启。
- 强调色：系统蓝选中；其他色显示「即将支持」，点击 toast。
- 模型与 API（P3.0）：
  - Claude / GPT / Gemini 三张 provider 卡，显示已连接 / 未配置与当前模型。
  - 展开后可编辑 API Key、模型 ID、Base URL；模型与地址有默认值和提示。
  - 支持「保存」「测试连接」「移除密钥」，反馈区分成功 / 失败 / 进行中。
  - 已保存密钥只显示掩码末四位；输入框留空表示保留。
  - 明确提示：桌面端密钥存 Windows 凭据管理器，前端只显示末四位；浏览器调试模式存 `localStorage`。
- 网页版聊天（P5，桌面端）：
  - 每个 provider 一行：头像、名称、「打开」按钮与网页模式开关。
  - 「打开」建立独立网页窗口（`webchat-<provider>`），复用应用共用的 WebView2 配置，登录一次即可。
  - 开关只切换该 provider 的私聊/圆桌请求走网页会话还是 API；关闭时回退 API 配置。
  - 浏览器调试模式下开关与按钮禁用，并提示仅桌面端可用。
- 关于：TableX 0.3.0 · 桌面预览。
- Esc 关闭；点击遮罩关闭。

### 7.9 交付物导出（F-09）

- 导出格式：Markdown（`.md`）。
- 文件名：`AI-笔记应用-首版产品方案.md`。
- 内容：标题、摘要、各章节。
- 使用 Blob + `<a download>` 触发浏览器下载。
- 同时支持复制全文到剪贴板。

### 7.10 私聊（F-10，P3.0 真实）

- 头部：头像、名字、当前模型、`私聊` 标签、`已连接` 状态；提供模型设置入口。该 provider 切到网页模式时，状态、副标题与输入框模型胶囊显示 `网页版`。
- 会话持久化到本机；首次进入使用三条预置上下文，之后保存真实消息。
- 已配置：顶部绿色连接条（模型 + 直连说明）；输入框可用。
- 未配置：虚线连接条 +「配置模型」；输入后发送会引导去设置，不清空草稿。
- 流式渲染：空响应阶段显示「正在思考…」，增量文本带光标；流式气泡不显示复制按钮。
- 停止：发送按钮切换为停止按钮，中止请求并保留已生成内容。
- 错误：红色错误气泡 + 底部「请求没有完成」提示 + 打开设置；错误信息按 401/403、429、5xx、网络连接分类。
- 用量：完成消息的 meta 显示 `↑输入 · ↓输出`，悬停显示精确 Token。
- 侧边栏私聊预览与时间随最新消息（含流式内容）实时更新。
- 「拉进圆桌」按钮保留占位提示，真实拉入在 P4。
- Enter 发送、Shift+Enter 换行、中文输入法组合态不误发；流式期间可继续编辑下一条草稿。

---

## 8. 视觉设计系统

### 8.1 关键词

**Liquid Glass · 克制 · 高可读 · 桌面级 · 冷静的科技感**

参考：iOS 26/27 的 Liquid Glass、macOS 最新窗口材质、Arc / Linear 的信息密度，但不做重渐变和花哨装饰。

### 8.2 材质层级

| 层级 | 用途 | 做法 |
|---|---|---|
| Window | 整个应用窗口 | 透明窗口 + 12px 连续曲率圆角；半透明底 + 径向高光 |
| Chrome | 标题栏、侧边栏 | `backdrop-filter: blur(24–34px) saturate(185%)` + 自适应 tint + 镜面收边 |
| Panel | 检查器、设置、浮层 | 更实的玻璃 tint + 顶部高光与底部暗边 |
| Surface | 消息气泡、卡片 | 高不透明度的实色/半透明，保证长文可读；不做玻璃叠玻璃 |
| Accent | 主按钮、状态、选中态 | 系统蓝，少量使用 |

**关键认知**：CSS `backdrop-filter` 只能模糊应用内图层，模糊不了桌面。当前实现让窗口本体透明、四角透出桌面，玻璃采样的是应用内壁纸光斑；要让玻璃真正采样桌面，仍需 Windows Mica / Acrylic 或 macOS vibrancy，目前未启用。

### 8.3 色彩

| Token | Dark | Light |
|---|---|---|
| `--desktop-bg` | `#070a0f` | `#e8edf5` |
| `--window-bg` | `rgba(10,14,21,.48)` | `rgba(246,250,255,.40)` |
| `--panel-bg` | `rgba(18,24,33,.48)` | `rgba(255,255,255,.42)` |
| `--surface` | `rgba(255,255,255,.045)` | `rgba(255,255,255,.60)` |
| `--text` | `#f2f6fb` | `#121722` |
| `--text-2` | `rgba(232,240,250,.66)` | `rgba(18,23,34,.62)` |
| `--text-3` | `rgba(232,240,250,.44)` | `rgba(18,23,34,.42)` |
| `--stroke` | `rgba(255,255,255,.10)` | `rgba(15,23,42,.09)` |
| `--accent` | `#0a84ff` | `#007aff` |

成员色：

| 成员 | 主色 | 渐变 |
|---|---|---|
| Claude | `#d97757` | `#f0b28f → #b85c3e` |
| GPT | `#10a37f` | `#6ee7c8 → #0a8f6f` |
| Gemini | `#7c8cff` | `#9db4ff → #5b5bff` |
| 你 | `#0a84ff` | `#64d2ff → #0a84ff` |

白板分类色：目标=蓝、约束=琥珀、决策=绿、分歧=红、待办=紫。

### 8.4 字体

```css
--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text",
  "Segoe UI Variable Text", "Segoe UI", "PingFang SC",
  "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
--font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display",
  "Segoe UI Variable Display", "Segoe UI", "PingFang SC",
  "Microsoft YaHei UI", sans-serif;
--font-mono: "SF Mono", "Cascadia Code", "JetBrains Mono", Consolas, monospace;
```

- 正文 13–14px / 1.65。
- 标题 18px / 650。
- 辅助信息 11–12px。
- 数字用 `font-variant-numeric: tabular-nums`。

### 8.5 圆角 / 间距 / 阴影

- 窗口 12px（`corner-shape: squircle`，最大化时直角）；卡片 14–18px；气泡 16px（左上角 6px）；按钮 10–12px；胶囊 999px。
- 间距基数 4px；常用 8 / 12 / 16 / 24。
- 阴影：窗口使用 DWM `shadow: true` 贴合圆角；浮层 `0 24px 70px rgba(0,0,0,.3)`；卡片 `0 12px 34px rgba(0,0,0,.16)`。
- 高光：`inset 0 1px 0 rgba(255,255,255,.32)` + 四周 `inset 0 0 0 1px rgba(255,255,255,.11)`。

### 8.6 动效

- 消息入场：`opacity 0→1` + `translateY(6px)` + `blur(4px)→0`，280ms。
- 弹簧：`cubic-bezier(.34,1.56,.64,1)`，用于浮层/交付物。
- 正在输入：三点呼吸，1.2s 循环。
- 成员发言光环：2s 脉冲。
- 设置/检查器：220–320ms ease-out。
- 尊重 `prefers-reduced-motion`，并在设置中提供手动开关。

### 8.7 玻璃实现要点

- 玻璃容器：半透明 tint + `backdrop-filter: blur(24–34px) saturate(185%) brightness(1.015)`；浮层 blur 40px。
- 高光边：上沿最亮的 inset 高光，四周 1px 柔光收边，底部一条极轻暗边，模拟玻璃厚度。
- 自适应：暗色只用极轻白 tint（5.5% / 11%），浅色提高到 40% / 62%；玻璃只用于导航/控制层。
- 噪声：极低透明度 SVG `feTurbulence` 叠加，去掉塑料感。
- 不做全屏折射/位移映射；圆角统一使用连续曲率（支持的 Chromium 生效，其他浏览器回退普通圆角）。
- 壁纸：深蓝/紫/青三个模糊光斑 + 暗角，浅色主题用低饱和粉蓝并提高光斑透明度，让玻璃背后有可见的色彩流动。
- 降级：「减少透明度」关闭全部 `backdrop-filter` 与浮层背景模糊，回到实色面板；不跟随系统 `prefers-reduced-transparency`（Windows 的“透明效果”开关只影响系统亚克力合成）。

### 8.8 性能与降级

- 同屏 `backdrop-filter` 主层不超过 4 个。
- 消息列表不做逐 token 重渲染；剧本阶段用整条入场。
- 提供「减少透明度」：关闭 `backdrop-filter`，切不透明材质。
- 提供「减少动态效果」：关闭脉冲/位移动画。
- 目标：1440×900 下滚动 60fps，首屏 < 1s（本地开发环境）。

---

## 9. 原型剧本（历史资料，已移除）

> 以下剧本、演示任务与示例交付物仅保留为设计历史。v0.11.0 构建产物中已不再包含这些数据，运行时也不会播放剧本。

### 9.1 演示任务

| 字段 | 内容 |
|---|---|
| 标题 | AI 笔记应用 · 首版产品方案 |
| 目标 | 为知识工作者设计一款 AI 笔记应用，6 个月内做出 MVP |
| 交付物 | 一页产品方案 + 风险清单（Markdown） |
| 约束 | 面向个人知识工作者；小团队 6 个月；首版不做社交和多人协作 |
| 预算 | 50k tokens |

### 9.2 成员

| 成员 | 角色 | 模型展示 | 作用 |
|---|---|---|---|
| Claude | 主持 · 产品 | Claude Opus 5.5 | 收敛问题、分派任务、最终汇总 |
| GPT | 设计 · 体验 | GPT | 盯用户信任、交互成本、场景聚焦 |
| Gemini | 技术 · 风险 | Gemini | 盯成本、隐私、技术边界 |

### 9.3 时间线（摘要）

1. 你下发任务。
2. Claude 确认目标与约束，拆成三件事。
3. 阶段一：独立初稿。
   - Claude：定位「会自己长出来的笔记」，捕捉 → 关联 → 回顾。
   - GPT：AI 自动整理会破坏信任，首版必须「建议式」；捕捉 < 2 秒。
   - Gemini：反对全自动知识图谱；本地优先 + 向量检索；隐私是底线。
4. 阶段二：交叉评审。
   - Claude 接受建议式，但需要一个强场景撑住 AI 感。
   - GPT：会议纪要和随手记是两个心智，首版只能选一个。
   - Gemini：站 GPT，会议管线成本和 6 个月工期不匹配。
   - 主持人发起投票：A 随手记 + 关联；B 会议纪要。
   - 三人投票 A；白板记录决策与分歧。
5. 你插话：「首版要不要做移动端？」
   - Claude：不做原生，桌面 + 浏览器插件，移动端响应式兜底。
6. 阶段三：收敛与交付。
   - Claude 汇总最终方案。
   - Gemini 补风险清单。
   - 生成交付物卡片，检查器自动切到「交付物」。

### 9.4 交付物内容

- **定位**：会自己长出来的笔记。
- **目标用户**：高频记录、整理习惯不稳定的个人知识工作者。
- **MVP 范围**：桌面端 + 浏览器插件；本地优先；AI 建议式关联/摘要/问答；每周回顾。
- **不做清单**：社交、多人协作、原生移动端、全自动知识图谱、云同步（V2）。
- **关键指标**：次周留存 > 35%；每条笔记平均采纳 1 条 AI 建议。
- **风险**：隐私与本地存储、模型延迟与成本、AI 建议质量、跨平台同步复杂度。

---

## 10. 技术方案

### 10.1 P1 技术栈

| 层 | 选择 |
|---|---|
| 框架 | React 19 + TypeScript |
| 构建 | Vite |
| 状态 | Zustand |
| 动效 | Motion（`motion/react`）+ CSS |
| Markdown | react-markdown + remark-gfm |
| 图标 | lucide-react |
| Provider | Claude 官方 `@anthropic-ai/sdk`；GPT/Gemini 原生 `fetch` + SSE |
| 样式 | 原生 CSS + CSS 变量 + BEM 风格类名 |
| 包管理 | pnpm |

不引入 Tailwind、组件库、路由库。单页应用，用状态切换视图即可。Anthropic SDK 采用动态 `import()`，只在首次 Claude 请求时加载，避免拖慢首屏。

### 10.2 目录结构

```
TableX/
├── docs/
│   └── PRD.md
├── src/
│   ├── components/       # 视图与组件（含 ProviderSettings）
│   ├── data/             # 成员、房间模板、阶段定义
│   ├── hooks/            # 主题、快捷键
│   ├── i18n/             # 中文文案表
│   ├── services/
│   │   └── providers/    # types / defaults / prompts / anthropic / openai / gemini / index
│   ├── stores/           # useAppStore / useProviderStore / useChatStore
│   ├── styles/           # tokens / base / glass / app
│   ├── App.tsx
│   ├── main.tsx
│   └── types.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

### 10.3 状态与数据

- `useAppStore`：视图、主题、偏好、检查器、圆桌运行、消息、白板、预算、Toast。
- `useProviderStore`：三家 provider 的 `apiKey / model / baseUrl`，通过 Zustand persist 写入 `tablex.providers.v1`；缺失字段与默认值深度合并。
- `useChatStore`：三家私聊的 `conversations` 与 `streaming`；桌面端写入 SQLite，浏览器模式写入 `tablex.chats.v1`。初始会话为空，不再注入示例对话。
- 圆桌消息是扁平数组，`kind` 区分 phase / conductor / whiteboard / message / deliverable；私聊消息是更轻的 `PrivateChatMessage`。
- 白板与交付物同时存在于消息流和检查器，共享同一份数据。
- 设置与私聊持久化到 `localStorage`；URL 参数支持 `?theme=dark`、`?view=private-claude`、`?settings=1`，用于截图与直达页面。

### 10.4 真实运行编排

- `startLive()` 校验三家 Key 与任务目标，调用 `services/roundtable.ts` 的 `runRoundtable`。
- 每轮由主持人串行调度，流式事件经 `RoundtableEvent` 写入 store；`stopLive()` 通过 `AbortController` 中止并保留已生成内容。
- 运行快照节流写入 SQLite，历史运行可从检查器「历史」载入。
- P1 的剧本类型、播放引擎与 `data/scenario.ts` 已删除。

### 10.5 P3.0 Provider 适配层（已实现）

前端先建立与 Tauri 无关的适配器边界，后续接 Rust 时只替换 transport：

```ts
type StreamRequest = {
  config: ProviderConfig       // apiKey / model / baseUrl
  system: string
  messages: ChatTurn[]         // user / assistant
  signal: AbortSignal
  handlers: { onDelta(text): void; onUsage?(usage): void }
  maxTokens?: number
}

streamProvider(agent, request): Promise<void>
```

- **Claude**：动态加载 `@anthropic-ai/sdk`，`messages.stream` + `text` 事件增量，`finalMessage()` 取 usage；浏览器环境显式 `dangerouslyAllowBrowser`。
- **GPT**：`POST /chat/completions`，`stream: true` + `stream_options.include_usage`，逐行解析 `data:`，支持 AbortSignal。
- **Gemini**：`POST /models/{model}:streamGenerateContent?alt=sse`，解析 `candidates[].content.parts[].text` 与 `usageMetadata`。
- **测试连接**：Claude 用 Anthropic models 端点；GPT 用 OpenAI models；Gemini 用 Google models；15 秒超时，401/403、404 等给可操作提示。
- **错误分类**：ProviderError 携带 status；网络失败单独识别；UI 映射为鉴权、限流、5xx、空响应、网络五类。
- **取消**：每个 provider 独立 AbortController；中止后保留部分文本，删除空占位。
- **增量渲染**：前端按 `requestAnimationFrame` 合批写入 store，避免逐 token 触发大量 React 渲染。

**安全边界**：P3.0 密钥仅保存在本机浏览器 `localStorage`，UI 明确提示；浏览器直连受各厂商 CORS 策略影响。P3.1 迁移后密钥不再进入前端持久层。

### 10.6 P3.1 Tauri 桌面壳（已实现）

- Tauri v2 + Rust MSVC 工具链接入，`src/` 前端原样复用；`pnpm desktop` 启动桌面窗口，`pnpm desktop:build` 已配置 NSIS 打包（本机因安全软件删除 release 构建脚本未完成验证，见 15.6）。
- 无边框透明窗口 `decorations: false` + `transparent: true` + `shadow: true`，自绘 Windows 风格按钮（最小化 / 最大化 / 关闭，位于标题栏最右），标题栏与品牌区声明 `data-tauri-drag-region`；窗口控制权限在 capabilities 中逐项声明。P4.1 起内容全出血；窗口四角 12px 连续曲率圆角，最大化时自动切为直角（`data-maximized`），窗口外不再有矩形底板。
- Rust 命令：`secret_status` / `set_secret` / `clear_secret`、`test_connection`、`stream_chat` / `stop_stream`、`load_chats` / `save_chat`、`record_usage` / `usage_summary`。
- 密钥：Windows Credential Manager，服务 `com.tablex.desktop`，条目 `provider:<id>`；前端只拿“是否已配置 + 末四位”，`localStorage` 中的 `apiKey` 在 Tauri 模式下恒为空。
- 流式：`reqwest` 发起请求，字节缓冲按行解析 SSE（避免 UTF-8 分片乱码），事件经 `Channel<StreamEvent>` 增量推送；`CancellationToken` + 请求 ID 注册表支持中途停止，停止后保留部分文本。
- 网络：由 Rust 进程发起，彻底规避浏览器 CORS；连接测试同样走 Rust，Claude 用 models 端点，GPT 用 `/models`，Gemini 用 `/models`。
- SQLite：`%APPDATA%\com.tablex.desktop\tablex.db`，WAL 模式，`private_messages(agent, position, id, author, text, time, status, input_tokens, output_tokens)`；启动时读取并恢复私聊，发送与完成时整体替换该 agent 的消息序列。
- 用量账本：`usage_events(agent, model, input_tokens, output_tokens, source, created_at)`；每次私聊请求结束（含停止后已产生的用量）记录一条，侧边栏按本地月初 / 今日聚合，用内置公开单价与固定汇率估算 CNY，软预算只驱动进度条（默认 ¥50，可在设置中修改）。
- 迁移：首次以桌面版启动时，P3.0 的 `localStorage` 密钥自动写入凭据管理器，私聊会话自动写入 SQLite，成功后清理浏览器存储。
- 运行时自适应：`src/services/platform.ts` 判断 `__TAURI_INTERNALS__`，前端自动在浏览器适配器与 Tauri 传输层之间切换。
- 窗口材质：CSS `backdrop-filter` 分层玻璃（标题栏 / 侧栏 / 检查器 / 输入区 / 浮层），玻璃背后是应用内壁纸光斑；原生 Mica / Acrylic / `NSVisualEffectView` 尚未启用。

### 10.7 P4.1 真实圆桌编排（已实现）

- 复用 P3.1 的 Rust 流式代理：前端编排器 `src/services/roundtable.ts` 逐次调用 `streamProvider`，事件经回调驱动现有消息/活动/引用渲染层。
- 四轮固定流程：澄清与计划 → 独立初稿 → 交叉评审 → 收敛与交付。Claude 主持并做计划与终稿，GPT 与 Gemini 分别从体验和技术视角发言；上一轮内容进入下一轮上下文，初稿阶段互相不可见。
- 预算：任务内可编辑 Token 预算（最低 2000），达到 95% 后不再发起新请求，运行标记为 `stopped` 并保留内容；单次请求 `max_tokens` 同时受剩余预算约束。
- 白板：开始时用目标与约束初始化（作者为「你」），评审中检测分歧，交付后生成决策与待办。
- 交付物：终稿要求输出 `# 标题`、`> 摘要`、`## 章节`；前端解析为 `Deliverable`，可导出 Markdown/复制，并写入 `room_artifacts`。
- 运行事件：阶段、主持人、打字态、消息增量、活动、白板、预算、交付物统一为 `RoundtableEvent`。
- 持久化：`room_tasks`（当前任务）、`room_runs`（状态、事件、白板、交付物、Token、费用，按 run_id upsert，读取最新一条）、`room_artifacts`（导出物）。写入以 700ms 节流执行，运行结束立即落库。
- 恢复：启动时恢复任务与最新运行快照；若快照状态仍为 `running`，转为 `stopped` 并追加「上次运行在应用关闭时中断」说明。
- 任务编辑：圆桌卡片与检查器均可打开任务面板，修改标题/目标/交付物/约束/预算；运行中禁止保存，保存后下一次运行生效。
- 用量：圆桌请求同样写入 `usage_events`（`source = room`），运行费用实时累计。

---

## 11. 阶段计划

| 阶段 | 内容 | 出口标准 |
|---|---|---|
| P0 | PRD 定稿 | 本文档确认 |
| P1 | 浏览器可点击原型 | 圆桌+任务主流程可完整播放，视觉/交互可评审 |
| P2 | 评审与定稿 | 收集一轮意见，视觉和交互修改完成 |
| P3.0 | 真实私聊（浏览器） | 3 家 provider 流式可用；密钥/模型设置、停止、错误恢复、会话持久化完成（**已实现**） |
| P3.1 | Tauri 壳 | 桌面运行时、系统钥匙串、Rust provider 代理、SQLite 落地（**已实现**）；安装包构建已配置，本机受安全软件阻断未验证 |
| P4 | 任务流水线 | 真实任务可分工、讨论、汇总、导出，预算可控（P4.1 **已实现**） |
| P5 | 网页版聊天接入 | 可在应用内使用网页版 ChatGPT / Claude / Gemini 会话，复用免费或订阅额度（P5.0 **已实现**：内嵌网页窗口、适配脚本、Rust 轮询桥接；私聊与圆桌均可用） |
| P5.1 | 可靠性与交付体验（v0.9.0） | 单 provider 串行、连续追问、运行历史、HTML/PDF 导出、可配置预算与用量明细、主题色、首字超时与重试、单测与 CI（**已实现**） |
| P5.2 | 多圆桌（v0.10.0） | 动态房间列表、自定义新建、按 `roomId` 加载任务与运行、切换隔离、上次房间恢复（**已实现**） |
| P5.3 | 圆桌管理（v0.11.0） | 重命名、删除、拖拽排序与上移/下移，运行中保护和删除后回退（**已实现**） |

P1 内部顺序：

1. 工程骨架 + 设计 token + 玻璃外壳。
2. 侧边栏 + 标题栏 + 圆桌头部。
3. 消息流 + 剧本播放 + 白板/任务检查器。
4. 交付物卡片 + 导出。
5. 私聊壳 + 设置面板 + 主题/降级。
6. 响应式、构建校验、截图自查。

---

## 12. 验收标准（P1）

- [x] `pnpm dev` 可启动，`pnpm build` 无 TypeScript 错误。
- [x] 首屏看到完整的 TableX 圆桌界面，Liquid Glass 风格明确但不影响阅读。
- [x] 剧本可自动播放，也可暂停、继续、下一步、重播、1x/2x。
- [x] 阶段分隔、主持人决策、白板更新、成员并行输入、预算增长均可见。
- [x] 右侧检查器三个 Tab 内容完整；白板有未读提示，交付物到达时自动展开检查器。
- [x] 交付物卡片可查看，可导出 Markdown，可复制。
- [x] 私聊壳可切换，设置面板可开关。
- [x] 主题跟随系统，可手动切换；减少透明度、减少动效真实生效。
- [x] 1440×900 下布局无溢出；1180px 以下检查器覆盖显示。
- [x] 键盘：Enter 发送、Shift+Enter 换行、Esc 关闭浮层。
- [x] 无控制台报错，无真实网络请求。

---

## 13. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 玻璃效果过度 | 可读性差、廉价感 | 克制版：消息区实色，玻璃只在外壳/浮层 |
| CSS 玻璃 ≠ 原生材质 | 与 macOS 观感有差距 | P1 先确认布局与材质逻辑，P3 叠加原生 vibrancy/Mica |
| 剧本感太强 | 评审时像“假产品” | 私聊已接真实模型；圆桌保留 DEMO 徽标并明确剧本边界 |
| 依赖版本兼容 | 构建失败 | 用 pnpm 安装当前稳定版，锁定 lockfile |
| Tauri 工具链缺失 | 打包阻塞 | 已安装 Rust stable + Build Tools 2022；文档记录 `vcvars64.bat` 前置步骤 |
| 浏览器明文存 Key | 被同机恶意脚本/扩展读取 | 桌面端已迁 Windows 凭据管理器，前端只留掩码；浏览器调试模式仍明示风险 |
| 浏览器 CORS | 某些 provider/代理无法直连 | 桌面端由 Rust 发起请求彻底规避；浏览器模式仍支持自定义 Base URL |
| 真实响应延迟不可控 | 用户以为卡死 | 流式思考文案 + 光标 + 停止按钮；后续可加首 token 超时提示 |
| 跨平台差异 | Windows/macOS 视觉不一致 | 平台自适应标题栏与材质，设计 token 保持一致 |

---

## 14. 待定项

1. ~~P3 首发的 2 家 provider~~：P3.0 已同时支持 Anthropic、OpenAI、Google Gemini。
2. 模型价格表来源与更新策略（用户可编辑，避免硬编码过期价格）；当前用量卡读取真实账本，按内置单价估算。
3. ~~Tauri 第一步：先接系统钥匙串 + Rust HTTP 代理，还是先做 SQLite 会话迁移~~：P3.1 已完成，先接壳与密钥/代理，再落 SQLite。
4. ~~网页版聊天接入的合规边界与站点适配范围~~：P5.0 已按「只驱动页面输入框、不读取或导出 Cookie/凭据」实现；后续需跟进三站 DOM 改版与登录/SSO 兼容性。
5. macOS 是否上架 App Store（透明窗口需要 private API，可能被拒）。
6. 多人协作是否进入路线图（当前明确单人本地）。

---

## 15. 实现与验证记录

### 15.1 工程结构

| 路径 | 作用 |
|---|---|
| `src/data/` | 成员、房间模板、阶段定义、私聊入口（不含示例对话或示例交付物） |
| `src/stores/useAppStore.ts` | 视图、主题、圆桌运行、检查器、指挥面板、Agent 运行状态、Toast |
| `src/stores/useProviderStore.ts` | Provider 配置（Key/模型/Base URL），persist 到 `tablex.providers.v1` |
| `src/stores/useChatStore.ts` | 私聊消息、流式状态、发送/停止、错误映射，persist 到 `tablex.chats.v1` |
| `src/services/providers/` | 适配器边界：types、defaults、prompts、Anthropic SDK、OpenAI SSE、Gemini SSE、连接测试、webchat（P5 前端桥接） |
| `src-tauri/src/webchat.rs` | P5 网页窗口注册表、适配脚本注入、`eval_with_callback` 读取、轮询与取消 |
| `src-tauri/assets/webchat-adapter.js` | 注入到 ChatGPT / Claude / Gemini 页面的适配脚本（选择器集中于此） |
| `src/hooks/` | `useTheme` 应用主题/降级；`useShortcuts` 全局快捷键 |
| `src/components/` | 标题栏、侧边栏、圆桌、成员栏、消息流、活动/交接行、检查器、指挥面板、私聊、ProviderSettings、设置、Toast |
| `src/styles/` | `tokens`（双主题）、`base`、`glass`（镜面描边/按钮）、`app`（布局与 Agent 组件） |
| `src/utils/files.ts` | Markdown / HTML 导出、打印与复制 |
| `docs/PRD.md` | 本文件 |

技术栈：React 19 + TypeScript + Vite + Zustand + Motion + react-markdown + `@anthropic-ai/sdk`；未引入 Tailwind、路由或组件库（见 D6）。

### 15.2 验证结果（2026-12-11）

用 headless Edge + CDP 在 1440×900、1080×760、820×700 三档实测：

- `pnpm build` 通过（`tsc --noEmit` + Vite）。
- 剧本可完整播放到「已交付」；暂停、继续、下一步、重播、1x/2x 状态正确；自动滚动无漂移。
- 检查器三 Tab 内容完整；白板未读点在切到白板后清除。
- 导出 Markdown 生成有效 `.md` 文件；复制在授予剪贴板权限后成功，含 `execCommand` 兜底。
- 私聊切换、只读壳、拉进圆桌提示、搜索过滤、提及菜单、附件提示、非产品圆桌提示均正常。
- 主题跟随系统与手动循环、减少透明度（模糊归零）、减少动效（动画 1e-06s）均真实生效。
- 设置面板：初始聚焦容器、Tab 循环、Esc 关闭。Enter 发送、Shift+Enter 换行可用。
- 控制台 0 报错；应用自身只请求本地 Vite 模块，无外部 API/字体/图片请求。
- ≤1180px 时检查器改为右侧覆盖抽屉并默认关闭，避免遮挡圆桌控制。

### 15.3 已知限制

- 首屏主 chunk 约 601 kB（gzip 192 kB）；Anthropic SDK 已拆为 436 kB 异步 chunk，仅 Claude 首次请求时加载。
- CSS 玻璃无法真正采样桌面：窗口本体透明、四角露出桌面，但玻璃模糊的是应用内壁纸光斑；Mica / vibrancy 尚未开启。
- 圆桌已接入真实编排，剧本驱动已移除；未配置模型时只显示空白房间与任务模板。
- 桌面端密钥已入 Windows 凭据管理器；浏览器调试模式仍使用 `localStorage`。
- 桌面端由 Rust 直连，不受 CORS 限制；浏览器模式仍可能受限。
- 私聊会话、圆桌任务、运行快照与交付物均已落 SQLite；剧本演示已移除。
- 侧边栏费用是「内置公开单价 × 固定汇率 7.2」的估算，不是厂商账单；月度软预算默认 ¥50，v0.9.0 起可在设置中修改。
- 附件、拉进圆桌仍为占位。
- 网页版聊天依赖各站点 DOM 选择器，改版后可能失效（v0.9.0 起设置页提供输入框健康检测）；已登录的 SSO/验证码页面可能拒绝内嵌，需要先在独立窗口中手动完成登录。
- 网页模式没有 Token 用量与费用统计（站点不提供），用量账本只记录 API 请求。
- 安装包未做代码签名与自动更新；分发时 Windows SmartScreen 可能提示未知发布者。

### 15.4 P2 视觉与 Agent 交互强化（2026-12-11）

在不改变 P1 数据模型边界的前提下，补齐「Agent 正在运行」的可读性：

- **成员运行态**：成员栏由静态标签升级为状态卡，映射待命 / 执行中 / 协同中 / 暂停 / 已完成；执行中显示当前工具动作，完成后回显最后一次实际工作。
- **工具活动流**：剧本新增 12 个工具/交接事件（读取、检索、生成、校验、交接），以紧凑活动行插入消息流；运行中的最后一条带扫描光效，交接以成员胶囊呈现。
- **成员间 @ 提及**：剧本发言自然点名同伴，消息内渲染为成员色 @ 胶囊（含 @全体成员）；被点名成员卡出现 @ 角标与「刚被点名 · 准备回应」状态，点名关系随最新发言流转。
- **回复引用**：发言可携带对被回复消息的引用条（成员胶囊 + 摘要），点击滚动并高亮原消息；单成员打字态显示「GPT 正在回复 @Claude」，并区分并行起草。
- **运行遥测**：头部实时显示耗时、轮次、Token 用量与工具调用数；`runElapsed` 仅在播放时累计，重播归零。
- **轨迹 Tab**：运行概览（状态、耗时、轮次、工具调用、交接、Token、费用、消息）、预算进度、完整时间线；白板/交付物条目可直达对应 Tab。
- **指挥面板**：`Ctrl/⌘ K` 打开，按运行 / 视图 / 外观 / 私聊 / 圆桌分组搜索；支持方向键、Enter、Esc、焦点循环与 ARIA combobox/listbox；命令复用导出/复制能力。
- **快捷键**：`Space` 开始/停止圆桌（输入框、按钮等交互元素内不劫持）；窄屏隐藏次要遥测，成员栏自动压缩。

验证方式延续 headless Edge + CDP：1440×900、1080×760、760×620 三档；深浅色、减少透明度、减少动效；验证了指挥面板搜索/执行、Space 与 Esc、完成态自动展开交付物、轨迹统计与导出。新增验证：@ 胶囊与回复引用渲染、点名成员卡状态、正在回复文案、窄屏引用截断。控制台 0 报错，应用无外部请求。

### 15.5 P3.0 真实私聊（2026-12-11）

在未安装 Rust/MSVC 的前提下，先把「真实模型链路」以浏览器可运行的方式打通，并保留 Tauri 替换边界。

**新增能力**

- **三家 provider 真实流式**：Claude（官方 SDK）、GPT（OpenAI Chat Completions SSE）、Gemini（streamGenerateContent SSE）。
- **模型设置**：三张 provider 卡；API Key / 模型 ID / Base URL；保存、测试连接、移除密钥；密钥掩码；本机存储风险提示。
- **私聊真实对话**：已连接/未配置双态；思考态、流式光标、停止并保留部分结果；Token 用量；错误分类与设置入口。
- **持久化**：Provider 配置与会话分别写入 `tablex.providers.v1` / `tablex.chats.v1`；流式占位不落盘。
- **侧边栏联动**：私聊预览与时间取最新消息，流式中显示「正在回复…」。
- **渲染性能**：增量文本按 `requestAnimationFrame` 合批更新，避免逐 token 重渲染。

**关键文件**

- `src/services/providers/types.ts`：`ProviderConfig`、`ChatTurn`、`StreamRequest`、`ProviderError`。
- `src/services/providers/anthropic.ts`：动态导入 SDK，`messages.stream` + `text` + `finalMessage`。
- `src/services/providers/openai.ts` / `gemini.ts`：fetch + SSE + AbortSignal + usage。
- `src/services/providers/index.ts`：`streamProvider` 分发、`testConnection`、`isConfigured`。
- `src/services/providers/prompts.ts`：成员角色与私聊语气约束。
- `src/stores/useProviderStore.ts` / `useChatStore.ts`：配置、会话、流式生命周期。
- `src/components/ProviderSettings.tsx`：设置面板中的模型与 API 管理。
- `src/components/PrivateChatView.tsx` / `MessageRow.tsx`：真实私聊状态、流式气泡、用量与错误。

**验证（headless Edge + CDP）**

- `pnpm build` 通过（`tsc --noEmit` + Vite）。
- 本地 mock 协议服务覆盖 Anthropic / OpenAI / Gemini 三种 SSE 格式，并支持 models 列表，用于连接测试。
- Claude：真实 SDK 发起请求，流式完成 255 字符，显示 `↑168 · ↓272`；停止按钮在流式中出现。
- GPT：流式完成 248 字符，显示 `↑152 · ↓260`。
- Gemini：流式完成 254 字符，显示 `↑143 · ↓268`。
- 设置：空 Key 保存被拦截；测试连接成功；保存后状态变「已连接」；移除密钥后回「未配置」且模型/地址保留。
- 停止：生成中点击停止，部分文本保留、光标与停止按钮消失、Toast 提示；刷新后部分内容仍在。
- 错误：不可达 Base URL 被归类为「无法连接模型服务…」，错误气泡 + 底部检查设置提示正常。
- 布局：1440×900 深/浅色、760×700 窄屏无横向溢出；侧边栏预览随消息更新。
- 控制台无应用异常；测试产生的 `ERR_UNSAFE_PORT` 仅来自故意的坏地址用例。

**边界**

- 以上验证使用本地 mock 协议服务，未消耗真实 API 额度；真实 Key 的端到端调用需用户在本机配置后复验。
- 仍需 P3.1 解决：系统钥匙串、Rust HTTP 代理（规避 CORS）、SQLite、Tauri 安装包。

### 15.6 P3.1 Tauri 桌面壳（2026-12-11）

**工具链**

- Rust stable 1.100.1（`x86_64-pc-windows-msvc`）+ Visual Studio Build Tools 2022（MSVC 14.44.35207）+ Windows SDK 10.0.26100。
- Tauri v2：CLI / API 2.13.0，`tauri` / `tauri-build` 2.13 / 2.8；WebView2 Runtime 使用系统自带版本。
- 构建前需加载 `vcvars64.bat` 以提供 `LIB` / `INCLUDE`；`pnpm desktop` 与 `pnpm desktop:build` 已封装前端与 Tauri 调用。

**桌面能力验证（WebView2 CDP，1440×900，真实 Tauri 窗口）**

- 运行时识别：`document.documentElement.dataset.runtime === 'tauri'`，`__TAURI_INTERNALS__` 可用；同一页面在浏览器模式仍走原适配器。
- 窗口：3 个自绘窗口按钮与 3 处拖拽区存在；最大化 `isMaximized` 由 `false → true`，再次点击恢复 `false`；最小化可生效，关闭按钮直接退出进程。
- 凭据：Claude / GPT / Gemini 分别保存 mock Key 后状态变「已连接」，连接测试均返回「连接成功，模型可用」；移除后回「未配置」、移除按钮禁用，模型与地址保留。
- 密钥不落前端：保存后 `localStorage['tablex.providers.v1']` 仅含 `apiKey: ""`、模型与 Base URL；重启应用后三家仍为「已连接」，说明读取的是 Windows Credential Manager。
- 流式（Rust 代理 + 本地 mock SSE）：Claude `↑168 · ↓268`、GPT `↑152 · ↓256`、Gemini `↑143 · ↓268`；首段文本在流式中可见，结束后气泡光标与停止按钮消失，无控制台异常。
- 停止：生成中点击停止，停止按钮消失、无错误提示，已生成的部分文本保留并写入存储。
- SQLite：首次启动把 P3.0 的 `localStorage` 会话迁移为 `claude 7 / gpt 5 / gemini 5` 行，迁移后删除 `tablex.chats.v1`；新发送一条消息后 `claude` 变 9 行；完整退出并重启后界面恢复 9 条消息，仍无浏览器会话缓存。
- `pnpm build`（`tsc --noEmit` + Vite）通过；Rust `cargo check` / `dev` 构建通过。

**打包（未完成验证）**

- `pnpm desktop:build`（NSIS）连续三次失败：release 构建在 `tauri-runtime` 自定义构建脚本阶段报 `os error 32`，随后改为 `os error 5`；检查发现 `target/release/build/tauri-runtime/.../out/build_script_build.exe` 在编译后被删除，仅余 `.d` / `.pdb`，符合本机端点安全软件拦截特征。清空 release 构建缓存、单线程重试均无效。
- 因此本机未产出安装包；开发构建（`pnpm desktop`）与上述所有运行时能力不受影响。在无此类拦截的机器上可重试 `pnpm desktop:build`。

**边界**

- 上述 provider 验证使用本地 mock 协议服务，未消耗真实额度；真实 Key 需用户在本机填入后复验。
- 本阶段圆桌仍是剧本驱动、运行数据尚未写入 SQLite；这两点已由 15.8 的 P4.1 补齐。
- P3.1 时窗口材质为不透明自绘玻璃；P4.1 后已改为透明圆角窗口 + CSS 分层玻璃，Mica 仍未启用；安装包即使构建成功也未做代码签名。

### 15.7 P4.0 真实用量账本（2026-12-11）

**实现**

- SQLite 新增 `usage_events`，按 `agent + model` 记录每次完成请求的输入/输出 Token、来源与 UTC 时间；`usage_summary(month_since, day_since)` 返回本月与今日聚合。
- Rust 新增命令 `record_usage` / `usage_summary`；前端新增 `src/services/usage.ts`（单价表、汇率、窗口与聚合）和 `src/stores/useUsageStore.ts`。
- 私聊流结束后（包括手动停止但已收到用量的情况）写入账本；侧边栏「本月用量」改为真实估算费用，显示软预算百分比、模型数与今日费用提示。
- 浏览器模式使用 `localStorage` 的 `tablex.usage.v1` 作为同一账本的降级存储。

**验证（本地 mock SSE，真实 Tauri 窗口）**

| 步骤 | 结果 |
|---|---|
| 初始状态 | 账本为空，侧边栏 `¥0.00`、`<1%` 不显示、`暂无调用`、进度条 0% |
| Claude 一轮 | `↑168 · ↓268`；账本 `claude / claude-opus-5-5 / 1 次`；费用 `¥0.04`；进度条 2%、模型数 1 |
| 页面重载 | 账本与 `¥0.04` 保持不变，确认来自 SQLite 而非内存 |
| GPT 一轮 | `↑152 · ↓252`；总费用 `¥0.06`；模型数 2 |
| Gemini 一轮 | `↑143 · ↓264`；总费用 `¥0.08`；模型数 3，三个 bucket 均按各自单价计算 |
| 静态检查 | `pnpm exec tsc --noEmit` 与 `cargo check` 通过 |

**边界**

- 验证使用 mock Token，费用按内置公开单价与固定汇率估算，不代表真实账单。
- 浏览器模式的账本已通过类型检查，但本轮未在普通浏览器中单独做端到端复验。
- P4.0 只覆盖私聊；圆桌运行尚未产生 `source = room` 的记录，待 P4.1 接入。
- 软预算 ¥50 为常量（v0.9.0 起可配置）。

---

### 15.8 P4.1 真实圆桌编排（2026-12-11）

**实现**

- 新增 `src/services/roundtable.ts`：4 轮流水线、主持人调度、预算停止、白板推导、Markdown 交付物解析。
- 新增 `src/services/roomStorage.ts` 与 Rust 命令 `load_room_task` / `save_room_task` / `load_room_run` / `save_room_run` / `save_room_artifact`；SQLite 新增 `room_tasks`、`room_runs`、`room_artifacts`。
- store 新增 `runStatus` / `runId` / `runCost` / `runDeliverable` / `taskSpec` 与 `hydrateRoom` / `startLive` / `stopLive` / `updateTask`。
- 新增任务编辑面板（`TaskSheet`）；圆桌头部、检查器、侧边栏、指挥面板全部改为读取实时运行状态。
- 窗口改为内容全出血，标题栏右侧为 Windows 风格最小化/最大化/关闭按钮（移除 macOS 红黄绿）。
- 移除整窗 `backdrop-filter` 与全窗噪声图层的 `mix-blend-mode: overlay`，修复部分视图切换时渲染不完整的问题。
- 运行快照写入改为 700ms 节流（原先的防抖会被连续 delta 无限推迟），保证运行中崩溃可恢复。

**验证（本地 mock SSE，真实 Tauri 窗口）**

| 步骤 | 结果 |
|---|---|
| 配置三家 + 开始圆桌 | 4 轮跑完，`done`；30 条事件；交付物卡片出现；费用 `¥0.27`、`3,582 / 50k tokens` |
| 交付物 | 检查器自动打开交付物 Tab；`导出 Markdown` 下载 `AI 笔记应用 · 首版产品方案.md`；可信点击「复制」提示「已复制到剪贴板」 |
| 停止 | 运行中点停止 → `已停止`，追加「已停止。已保留当前内容。」，SQLite 保存 `stopped` |
| 预算 | 预算改为 2000 后运行 → 2,251 / 2,000 时停止，提示「预算已用尽，运行已停止」 |
| 重启恢复 | 重载后恢复 `done` 快照（交付物、阶段、白板、费用）；运行中重载 → `stopped` + 中断说明 |
| 任务编辑 | 修改标题并保存，侧边栏/任务卡即时更新，`load_room_task` 返回新标题 |
| 窗口控制 | 最大化 → `-8,-8,3448,1400`；最小化 → `IsIconic=true`；恢复 → 回到 `1456×909` |
| 视图切换 | 私聊 ↔ 圆桌 ↔ 设置多次往返，内容完整渲染；无控制台异常 |
| 静态检查 | `pnpm exec tsc --noEmit` 与 `cargo check` 通过 |

**边界**

- 验证使用本地 mock 流式服务，Token 与费用为模拟值；真实 Key 需用户在本机复验。
- 圆桌为固定四轮串行编排，尚不支持模型自选发言者或用户指定的轮数。
- 任务编辑在运行中禁用；运行结束后的「再次运行」会使用最新任务。
- 历史运行只保留最新一条快照，尚不支持运行列表/审计视图。
- release 安装包构建仍受本机安全软件阻断（见 15.6），未复验。

### 15.9 P5.0 网页版聊天接入（2026-12-14）

**实现**

- 新增 `src-tauri/assets/webchat-adapter.js`：按站点注入的适配脚本，集中维护 composer / send / stop / assistant 选择器；只写入页面输入框、点击发送与停止、读取助手消息文本，不触碰 Cookie 与凭据。
- 新增 `src-tauri/src/webchat.rs`：`WebChatRegistry` 保存每个请求的取消令牌；`ensure_window` 创建 `webchat-<provider>` 独立窗口并注入脚本；`eval_with_callback` 取回页面 JS 结果；`run_ask` 发送后用 700ms 轮询检测新回复，文本稳定 2.2s 且停止按钮消失后完成，90s 无新回复、300s 总超时、页面连续 4 次取数失败或用户取消都会结束请求。
- 新增前端 `src/services/providers/webchat.ts`：`openWebChatWindow` / `webChatStatus` / `webPromptFrom` / `streamViaWebChat`；网页模式与 API 模式共用 `streamProvider`，圆桌与私聊都走同一条链路，`onReplace` 支持整段改写。
- `ProviderConfig` 增加 `mode: 'api' | 'web'` 并持久化；设置面板新增「网页版聊天」分区（打开窗口、逐 provider 开关），私聊头部与输入框胶囊显示 `网页版`。
- 网页模式不需要 API Key；`isConfigured` 在桌面端直接视为可用。网页请求不写入用量账本（站点不返回 Token）。

**验证（本地 mock 网页，真实 Tauri 窗口与 WebView2）**

| 步骤 | 结果 |
|---|---|
| 设置面板 | 三家各一行，`打开` 与开关可用；Claude 开关打开后 provider 状态显示 `网页版` |
| 私聊发送 | 打开 mock 网页窗口，输入框写入完整上下文并发送；回复以替换事件进入 TableX 气泡，结束后按钮恢复 |
| 停止 | 发送后点停止 → toast「已停止生成」，流式光标消失，网页侧停止按钮点击生效 |
| 静态检查 | `pnpm exec tsc --noEmit` 与 `cargo check` 通过 |

**边界**

- 验证使用本地 mock 页面，真实站点需用户登录后复验；三站 DOM 改版会使选择器失效，修复集中在 `webchat-adapter.js`。
- 内嵌窗口可能被 SSO/验证码拒绝，需先在窗口中手动完成登录。
- 网页模式与 API 模式可逐 provider 混用；同一 provider 同时被圆桌与私聊调用时没有并发锁，可能产生交织消息（v0.9.0 起由 `withProviderGate` 串行）。

### 15.10 圆桌追问（2026-12-14）

**实现**

- `src/services/roundtable.ts` 新增 `followUpSystemPrompt` 与 `followUpPrompt`：复用圆桌角色设定，把任务、已交付物（各节截断 700 字）与最近 10 条发言（每条截断 300 字）拼成单轮上下文，要求直接回答追问而不是重写方案。
- `useAppStore.sendUserMessage` 在 `runStatus` 为 `done / stopped / error` 且存在 `runId` 时，记录用户消息后转入 `followUp`；运行中或未开始时仍只作为插话记录。
- 追问按 `@GPT` / `@Gemini` / `@Claude` 路由，未指定时由 Claude 回答；只要求被点名成员已配置（API 或网页模式）。
- 追问复用 `streamProvider`：流式 delta / 整段替换、停止按钮、空回复与错误提示；中途停止保留已生成内容，空白占位消息会被移除。
- Token 计入 `budgetUsed`；API 模式同时更新运行费用并写入 `usage_events`（`source = room`），网页模式与圆桌一致跳过计费。追问消息随运行快照持久化。
- 追问期间开始新一轮圆桌会先中止追问；运行状态保持 `done / stopped / error` 不变，可连续追问。

**验证（本地 mock 网页 + mock SSE，真实 Tauri 窗口与 WebView2）**

| 步骤 | 结果 |
|---|---|
| 网页追问 | 圆桌交付后发送 `@Gemini …`，Gemini 网页窗口接收上下文并以流式替换回同步，消息署名 Gemini、模型显示 `网页版`，页面重载后仍在 |
| API 追问 | API 模式下发送 `@GPT …`，回复署名 GPT、模型 `gpt-4.1`；侧边栏用量从 ¥0.27 增至 ¥0.29，`usage_events` 新增一条 `source = room`，运行费用同步更新 |
| 停止 | 追问开始后点停止，按钮恢复为发送，未产生空白气泡 |
| 计费 | 网页模式追问后运行费用仍为 ¥0.00，`usage_events` 无新增 |
| 静态检查 | `pnpm exec tsc --noEmit` 与 `pnpm build` 通过 |

**边界**

- 每次追问只做单轮回复，不把上一轮追问自动带入下一轮的角色协作，也不重新生成交付物。
- 追问上下文取最近 10 条消息并截断，超长交付物或早期讨论可能被省略。
- 网页模式下追问同样受站点 DOM 与登录态影响。

### 15.11 v0.9.0 可靠性与交付体验（2026-12-14）

**实现**

- **并发锁**：新增 `src/services/providers/gate.ts`，按 provider 串行排队；`streamProvider` 统一包一层，私聊、圆桌与追问不会同时驱动同一个 API 或网页会话；等待中的请求可随 `AbortSignal` 立即取消，任务抛错时队列仍会释放。
- **连续追问**：`followUpAgent` 采用「本次 @ 指定 → 上次回答者 → Claude」的路由，`lastFollowUpAgent` 随运行快照持久化；追问上下文继续包含此前的追问回复，形成多轮链。
- **首字超时**：追问与私聊增加首 Token 看门狗（API 60s / 网页 120s，私聊网页 90s）。超时会中止请求，保留已生成文字；追问追加主持人提示「等待模型响应超时，请重试。」并弹出 toast。
- **私聊重试**：错误消息下方新增「重试」，会移除末尾未成功的用户消息与失败回复后重发；已有有效回复时不重复发送。
- **网页版健康检测**：Rust 新增 `web_chat_probe`，读取注入脚本的输入框与生成状态；设置页每个成员新增「检测」，内联显示窗口未开、页面未就绪、输入框正常或正在生成。
- **运行历史**：SQLite 新增 `list_room_runs` / `load_room_run_by_id` / `delete_room_run` 与 `RoomRunSummary`（状态、Token、费用、发言数、交付物标题、更新时间）；检查器新增「历史」Tab，可刷新、回看、删除当前或既往运行；回看中断的运行会标记为已停止并附说明，删除当前运行后房间回到未开始。
- **导出 HTML / 打印 PDF**：交付物新增「导出 HTML」与「打印 PDF」。HTML 为独立可打印文档（A4、`@page`、内联 Markdown 排版）；打印通过隐藏 iframe 调用系统打印，可另存为 PDF。
- **预算与用量明细**：设置页可配置月度软预算（¥1–¥100000，持久化），侧边栏进度条同步；用量面板按 provider / 模型展示本月费用、Token 与请求数。
- **主题色**：系统蓝 / 紫罗兰 / 青绿三套预设，含深色与浅色取值；`useTheme` 写入 `--accent`、`--accent-strong`、`--accent-soft` 与 `--bubble-you`，按钮、图标、进度条、焦点态随主题色生效，设置页提供实时色板。
- **测试与 CI**：Vitest 覆盖用量定价/聚合、交付物解析与追问提示、并发锁串行/跨 provider/取消/异常释放；`vite.config.ts` 增加 node 测试环境；GitHub Actions 在 Windows 上跑 `pnpm test`、`pnpm build`、`cargo clippy -D warnings` 与 `cargo build`。
- 版本号统一为 `0.9.0`（`package.json`、`tauri.conf.json`、`Cargo.toml`）。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 14/14 通过 |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.9.0`） |
| 主题色 | CDP 实测切到紫罗兰后 `--accent = #7c3aed`、`--accent-soft` 同步，偏好持久化为 `{"accent":"violet"}` |
| 预算 | 设置页改为 ¥88 后 `monthlyBudgetCny: 88` 持久化，侧边栏读取同一值 |
| 网页检测 | 未打开窗口时返回「窗口未打开，先点「打开」并登录。」 |
| 运行历史 | 注入两条运行后列表显示「已交付 / 已停止」、交付物标题、Token 与费用；回看停止运行恢复 2 条发言；逐条删除后 `list_room_runs` 返回 0，当前房间回到「待开始」 |
| 清洁状态 | 验证后重置为默认主题色与预算，删除测试运行，重启无残留 |
| NSIS 打包 | 失败：本机安全软件在 `tauri-runtime` 构建脚本阶段删除 `build_script_build.exe`（`os error 5/32`），非编译错误；开发构建与运行时不受影响 |

**边界**

- 真实站点的网页版登录与选择器健康只能在用户已登录的机器上验证；本环境仅验证了命令注册与未打开窗口的分支。
- 历史列表按房间取最近 50 条，未做搜索、分页与跨房间聚合。
- 超时只覆盖「首个 Token」；流式中途卡住仍依赖用户手动停止。
- 并发锁是应用进程内的内存队列，不跨多开实例。
- 主题色只作用于应用强调色；Claude / GPT / Gemini 的成员标识色保持不变。
- 交付物暂只导出 Markdown / HTML 与打印 PDF，未做 Word 导出与在线编辑。
- NSIS release 构建仍被本机安全软件拦截：`tauri-runtime` 构建脚本生成的 `build_script_build.exe` 被删除（`os error 5/32`），安装包未产出；`pnpm desktop` 的开发构建与运行时能力不受影响。
- NSIS 安装包仍未签名，自动更新、macOS 打包与账单导入不在本阶段范围。

### 15.12 v0.10.0 多圆桌（2026-12-14）

**实现**

- **房间表**：SQLite 新增 `rooms`（`room_id`、`title`、`template`、`created_at`、`updated_at`）与 `list_rooms` / `save_room`；`list_rooms` 左连 `room_tasks` 并取每个房间最新运行的 status / updated_at，供侧栏直接渲染。
- **内置房间**：`roomSeeds` 提供产品评审、代码评审、读书会；`ensureRooms` 首次启动注册缺失房间并补齐任务，已有任务（含旧版单房间任务）不覆盖；浏览器模式用 `tablex.rooms.v1` 记录房间，任务与运行改用 `tablex.room.task.v1:<roomId>` / `tablex.room.run.v1:<roomId>`，并兼容旧键。
- **房间状态**：store 新增 `activeRoomId`、`rooms`、`roomsBusy`、`createRoomOpen` 与 `hydrateRooms` / `refreshRooms` / `switchRoom` / `createRoom`。切换前保存当前快照，重置消息、白板、交付物、预算、历史与检查器状态，再按 `roomId` 载入任务和最新运行；加载序号防止快速切换时旧请求回填。
- **导航**：侧栏渲染动态房间，按模板显示图标，状态取当前房间实时运行态或历史状态；标题栏面包屑、圆桌标题跟随当前房间；命令面板可切换或新建圆桌；上次房间写入 `tablex.prefs.roomId`，重启恢复。
- **新建圆桌**：名称、目标、可选交付物；写入 `rooms` 与 `room_tasks` 后切换；模板为 `custom`。
- **运行约束**：运行中或追问中禁止切换；运行结束、修改任务、删除历史后刷新房间列表；历史 Tab 按 `activeRoomId` 重新取数。
- 版本号统一为 `0.10.0`（`package.json`、`tauri.conf.json`、`Cargo.toml`）。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 14/14 通过 |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.10.0`） |
| 房间列表 | 首次启动自动注册三个内置房间；注入代码评审运行后侧栏显示「已交付」，产品评审显示「已停止」，读书会「待开始」 |
| 切换隔离 | 切到代码评审只看到代码评审发言与交付物；切回产品评审只看到产品评审发言；新建房间为空房间 |
| 新建圆桌 | 通过侧栏表单创建「验证圆桌」，`list_rooms` 返回 `custom` 模板与已保存任务，标题栏 / 圆桌标题 / 侧栏同步 |
| 重启恢复 | 重载后仍停留在上次房间，任务与运行从 SQLite 恢复；清除测试数据后回到产品评审、无发言 |
| 清洁状态 | 删除验证房间与注入运行，偏好恢复 `{"theme":"system","accent":"blue"}` |

**边界**

- 本版本房间暂不支持删除、重命名与排序（v0.11.0 已补齐）；内置房间随 `ensureRooms` 在空库时补齐。
- 运行列表仍按房间取最近 50 条，不做跨房间聚合。
- 浏览器降级存储每个房间只保留最新一份运行，不支持多版本历史。
- 运行中切换会被拒绝，不会在后台并行运行多个圆桌。

---

### 15.13 圆桌管理（v0.11.0，2026-12-14）

**实现**

- **存储**：`rooms` 新增 `sort_order`；启动时用 `pragma_table_info` 检测并 `ALTER TABLE` 迁移旧库。`list_rooms` 按 `sort_order`、`created_at` 排序，`save_room` 对新房间追加到末尾。
- **命令**：`rename_room`（校验非空并更新 `updated_at`）、`delete_room`（事务内按 `room_artifacts` → `room_runs` → `room_tasks` → `rooms` 级联清理）、`reorder_rooms`（校验空值与重复 id，按数组下标写 `sort_order`）。
- **播种**：`ensureRooms` 仅在房间表为空时写入内置房间，已删除的房间不会在重启后复活；全部删除后下次启动恢复内置三间。
- **store**：新增 `adminRoomId` 与 `openRoomAdmin` / `closeRoomAdmin` / `renameRoom` / `deleteRoom` / `moveRoom`。删除当前房间前先落库，删除后按当前顺序回退到下一间（或第一间），重置房间状态并载入任务与运行；运行中或追问中删除当前房间会被拒绝；`moveRoom` 向上插到目标前、向下插到目标后，持久化失败时回滚列表。
- **界面**：房间行包在可拖拽容器中，拖放显示强调色指示线；悬停出现「⋯」打开管理面板（名称保存、上移 / 下移、两步删除确认）。至少保留一个圆桌，运行中的当前房间禁用删除；删除后的活动房间由侧栏、标题栏与圆桌页同步刷新。
- 版本号统一为 `0.11.0`（`package.json`、`tauri.conf.json`、`Cargo.toml`）。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 14/14 通过 |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.11.0`） |
| 重命名 | 侧栏「读书会」→「读书会·改名」即时生效，重载后保持，再改回原名称 |
| 上移 / 下移 | 读书会从末位移到首位、再移回末位，顺序写入 `rooms.sort_order` |
| 拖拽排序 | 将产品评审拖到读书会之后得到「代码评审 / 读书会 / 产品评审」，重载后保持；再拖回后恢复原顺序 |
| 删除 | 新建「临时房间」（自动切为当前房间）后两步确认删除；房间、任务与运行记录一并清除，活动房间回退到产品评审 |
| 数据清洁 | 验证后 SQLite 保留 3 个内置房间、3 条任务、0 条运行 / 交付物，无孤立任务；偏好恢复 `{"theme":"system","accent":"blue","roomId":"product-review"}` |

**边界**

- 删除不可恢复；内置房间被删除后不会自动出现，只有房间表为空时才会重新播种。
- 排序为单列手动顺序，不做分组、置顶或按最近使用自动排序。
- 管理面板不支持修改房间模板与任务内容；任务仍在检查器「任务」Tab 编辑。
- 侧栏搜索过滤时，拖拽仍按完整房间列表计算位置，未匹配的房间保持原相对位置。

---

### 15.14 服务商目录、控制台窗口与安装体验（v0.12.0，2026-12-14）

**实现**

- **控制台窗口**：`src-tauri/src/main.rs` 由 `cfg_attr(not(debug_assertions), windows_subsystem = "windows")` 改为无条件 `cfg_attr(windows, windows_subsystem = "windows")`，debug 构建不再使用 console 子系统，启动时不弹 cmd 窗口。
- **服务商目录**：新增 `src/services/providers/presets.ts`，内置 18 个预设：Anthropic、OpenAI、Google Gemini、DeepSeek、通义千问（DashScope 兼容模式）、MiniMax、Moonshot Kimi、智谱 GLM、火山方舟（豆包）、百川、零一万物、SiliconFlow、OpenRouter、Groq、Mistral、xAI、Ollama 本地与自定义。每个预设带 Base URL、模型候选与协议。
- **配置模型**：`ProviderConfig` 新增 `preset` 与 `protocol`（`anthropic` / `openai` / `gemini`）；成员仍是 Claude / GPT / Gemini 三个角色，服务商与模型逐成员可换。自定义预设可选协议并手填 Base URL 与模型。Ollama 与 localhost 服务允许空密钥，请求时不发送鉴权头。
- **Rust 分发**：`StreamRequest` 增加 `protocol`；`providers::stream` / `test` 按协议分派到 Anthropic、OpenAI 或 Gemini 实现，各协议仅在密钥非空时附带对应鉴权头；`test_connection` 增加 `protocol` 与 `key_optional`。
- **设置界面**：成员卡片新增「服务商」下拉（含全部预设）、模型输入与候选 `datalist`、Base URL；仅自定义预设显示「接口协议」。保存时校验模型与 Base URL，非本地服务要求密钥。
- **用量定价**：`usage.ts` 补充 DeepSeek、Qwen、GLM、Kimi、MiniMax、豆包、百川、Yi、Llama、Mistral、Grok 等模型单价与厂商级回退。
- **图标**：`src-tauri/icons/app-icon.svg` 重绘为 iOS 26 液态玻璃风格（蓝紫粉渐变、高光与镜面收边、圆形桌面与三席圆点），经 ImageMagick 渲染后用 `tauri icon` 生成全套图标。
- **安装程序**：新增 `nsis-header.bmp`（150×57）与 `nsis-sidebar.bmp`（164×314）品牌图；`tauri.conf.json` 配置安装 / 卸载图标、头部图、侧栏图、`lzma` 压缩、`currentUser` 安装模式与中英文语言（按系统语言自动选择）。
- 版本号统一为 `0.12.0`（`package.json`、`tauri.conf.json`、`Cargo.toml`、关于页）。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 19/19 通过（新增服务商预设 5 项） |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.12.0`） |
| 控制台窗口 | PE Optional Header Subsystem = 2（GUI），启动无 cmd 窗口 |
| 服务商界面 | 设置面板列出 18 个预设；模型候选、Base URL、协议与本地无密钥提示可用 |
| 安装包 | NSIS 安装程序带品牌头部图、侧栏图与新图标，中文界面 |

**边界**

- 预设模型列表为人工维护的常见型号，厂商上新需更新 `presets.ts`；用户可随时手填模型 ID。
- 未实现服务商模型列表的在线拉取；「测试连接」以一次最小请求验证，可能产生少量费用。
- 安装包仍未做代码签名；本机 release 构建受安全软件阻断，交付物为 debug 构建。

---

### 15.15 设置页模型管理、图标统一与网页窗口关闭（v0.12.1，2026-12-14）

**实现**

- **添加模型**：`ProviderConfig` 新增 `extraModels`；设置页模型字段旁新增「添加模型」，把输入框中的模型 ID 加入当前服务商的常用列表（去重、最多 50 个），以胶囊形式展示，支持点选与移除；保存时写入本地配置，重启后保留。
- **界面清理**：移除设置页网页版聊天的「P5」阶段标记；移除标题栏「圆桌」副标题与对应文案键；浏览器标题改为 `TableX`。
- **图标统一**：新增 `BrandMark` 内联 SVG（与 `app-icon.svg` 同源），替换标题栏与关于页的旧 CSS 图标；新增 `public/favicon.svg`；Windows 主窗口在启动时设置应用图标资源。
- **网页版窗口**：Rust 侧显式开启窗口边框、可调整与可关闭；`close_web_chat` 改用 `destroy` 强制关闭，避免页面 unload 逻辑阻塞；设置页的「打开」按钮在窗口存在时变为「关闭」，并每 2 秒刷新窗口状态。
- 版本号统一为 `0.12.1`。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 19/19 通过 |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.12.1`） |
| 模型添加 | 输入 `deepseek-chat` 点「添加模型」生成胶囊，保存后重开设置仍在列表 |
| 界面 | 标题栏无「圆桌」字样，设置页无 P5；标题栏与关于页显示新图标 |
| 网页版窗口 | 设置页「打开」打开窗口后按钮变为「关闭」，点击后窗口销毁、按钮恢复 |
| 安装包 | NSIS 安装程序 0.12.1，图标与品牌图沿用 v0.12.0 |

**边界**

- 常用模型列表按成员独立保存，不跨服务商共享；切换服务商会清空当前草稿中的追加项。
- 网页版窗口状态依赖 2 秒轮询，原生标题栏关闭后最迟 2 秒内同步到设置页。

---

### 15.16 添加入口可见性（v0.12.2，2026-12-14）

**实现**

- 设置页每张成员卡片在收起状态直接显示「添加模型」按钮，不再需要先展开卡片才能发现入口。
- 点击后展开该成员设置，并自动聚焦、全选模型输入框；输入模型 ID 后回车或点表单内的「添加模型」加入列表。
- 版本号统一为 `0.12.2`。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 19/19 通过 |
| 前端构建 | `pnpm build` 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.12.2`） |
| 界面 | 三张收起卡片均可见「添加模型」；点击后卡片展开且模型输入框获得焦点 |
| 安装包 | NSIS 安装程序 0.12.2 |

---

### 15.17 模型库（v0.13.0，2026-12-14）

**实现**

- 设置页顶部新增「添加模型」按钮，新建完整模型条目：服务商预设、模型、Base URL、协议与 API Key。
- 每条模型可选择由 Claude / GPT / Gemini 使用，或「未指定」仅保存；同一成员只绑定一条模型，换绑自动释放或交换原模型。
- 网页版聊天设置移入模型配置表单，仅在模型属于成员自己的厂商时显示；移除独立分区。
- 自定义条目使用 `m-<uuid>` 凭据 ID，密钥仍存 Windows 凭据管理器；旧三成员配置自动迁移。
- 版本号统一为 `0.13.0`。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 24/24 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.13.0`） |
| 界面 | 添加 Qwen / Ollama 模型、换绑 GPT、删除未指定模型与重启迁移均通过 CDP 验证 |
| 安装包 | NSIS 安装程序 0.13.0 |

---

### 15.18 品牌图标统一（v0.13.1，2026-12-14）

**实现**

- 以用户提供的 RoundtableX 图标（1024px PNG + 多帧 ICO）替换全套应用图标：16–512px PNG、ICO、ICNS、Windows Store 尺寸、Android / iOS 资源。
- 标题栏与关于页的 BrandMark 改为新图标位图；favicon 改为 64px PNG。
- 安装程序头部与侧栏品牌图重绘为深色底 + 新图标。
- 版本号统一为 `0.13.1`。

**验证**

| 项目 | 结果 |
|---|---|
| 静态检查 | `pnpm exec tsc --noEmit` 通过 |
| 单元测试 | `pnpm test` 24/24 通过 |
| Rust 检查 | `cargo check` 通过（`tablex v0.13.1`） |
| 安装包 | NSIS 安装程序 0.13.1；应用与安装程序 PE 子系统均为 GUI |
| 图标 | 主窗口、任务栏、安装/卸载程序、安装程序品牌图、标题栏、关于页与 favicon 均为新图标 |

---

## 16. 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| v0.1 | 2026-12-11 | 初版：确认单人本地、Windows 优先、UI 原型优先、圆桌+任务范围、克制玻璃、剧本播放、中文界面、TableX 命名、系统蓝 |
| v0.2 | 2026-12-11 | P1 原型实现完成；补充实现/验证记录，验收项勾选；交付物未读改为到达时自动展开；窄屏检查器默认关闭 |
| v0.3 | 2026-12-11 | P2 视觉与 Agent 交互强化：成员运行态、工具活动/交接流、运行遥测、轨迹 Tab、指挥面板与全局快捷键；三档宽度与降级模式复验 |
| v0.3.1 | 2026-12-11 | 圆桌成员间 @ 提及与回复引用：成员色胶囊、被点名状态、正在回复目标、引用跳转高亮 |
| v0.4.0 | 2026-12-11 | P3.0 真实私聊：三家 provider 流式适配、模型设置与连接测试、停止/错误/用量、会话持久化；明确 P3.1 Tauri 工具链阻塞与密钥迁移计划 |
| v0.5.0 | 2026-12-11 | P3.1 Tauri 桌面壳：无边框窗口与控制按钮、Windows 凭据管理器、Rust 三家 provider 流式代理与取消、SQLite 会话与浏览器存储迁移、NSIS 构建配置；完成桌面运行时端到端验证（安装包构建受本机安全软件阻断，见 15.6） |
| v0.6.0 | 2026-12-11 | P4.0 真实用量账本：`usage_events` 表、`record_usage` / `usage_summary` 命令、三家 provider 聚合与费用估算、侧边栏真实用量替换演示数据；完成桌面端验证 |
| v0.7.0 | 2026-12-11 | P4.1 真实圆桌编排：4 轮流水线、流式发言与预算停止、白板推导、交付物解析/导出、任务编辑、运行快照与交付物落 SQLite、中断恢复；窗口改为全出血 + Windows 风格控制按钮；修复视图切换渲染不完整 |
| v0.7.1 | 2026-12-11 | 透明圆角窗口（12px 连续曲率，最大化直角）与 Liquid Glass 升级：更明显的透镜模糊/饱和度、镜面收边与壁纸光斑、浅色主题可读性；减少透明度降级覆盖浮层背景；不跟随系统透明度偏好 |
| v0.7.2 | 2026-12-14 | 界面文案清理：移除圆桌/白板/交付物/轨迹空态、设置、私聊横幅与底部的冗余说明，去掉重复的「本地优先 · 无遥测」标识；校正 P5 定义为接入 ChatGPT / Claude / Gemini 的网页版聊天（复用免费或订阅额度），不是把 TableX 做成网页聊天 |
| v0.8.0 | 2026-12-14 | P5.0 网页版聊天接入：独立 WebView2 网页窗口 + 注入适配脚本，Rust 用 `eval_with_callback` 驱动输入框、轮询回复并支持取消；`ProviderConfig.mode` 支持逐 provider 在 API 与网页会话间切换，私聊与圆桌共用链路；设置面板新增网页版分区，私聊显示「网页版」；完成 mock 网页端到端与停止验证 |
| v0.8.1 | 2026-12-14 | 圆桌追问：交付 / 停止 / 出错后可直接追问，`@GPT` / `@Gemini` / `@Claude` 指定回答者（默认 Claude）；复用 `streamProvider` 流式回复与停止，API 模式计入预算、费用与用量账本，网页模式跳过计费；追问随运行快照持久化；修复停止追问后残留空白气泡 |
| v0.9.0 | 2026-12-14 | 可靠性与交付体验：单 provider 并发锁、追问沿用上次回答者并形成多轮上下文、首 Token 超时与私聊重试、网页输入框健康检测；运行历史列表/回看/删除；交付物导出 HTML 与打印 PDF；月度软预算可配置与用量明细；三套主题色；Vitest 单测（14 项）与 Windows CI；版本统一 0.9.0 |
| v0.10.0 | 2026-12-14 | 多圆桌：`rooms` 表与 `list_rooms` / `save_room`；侧栏动态房间列表与按模板图标、状态；内置产品评审/代码评审/读书会与自定义新建；按 `roomId` 加载任务、运行与历史，切换重置状态并阻止运行中切换；上次房间持久化恢复；浏览器分房间存储键；版本统一 0.10.0 |
| v0.11.0 | 2026-12-14 | 圆桌管理：`rooms.sort_order` 迁移与 `rename_room` / `delete_room` / `reorder_rooms`；侧栏「⋯」管理面板支持重命名、上移/下移与两步确认删除；房间行拖拽排序并持久化；删除级联清理任务、运行与交付物，当前房间删除后自动回退；运行中禁止删除当前房间、至少保留一个圆桌；内置房间改为空库播种；版本统一 0.11.0 |
| v0.12.0 | 2026-12-14 | 服务商目录与安装体验：修复 debug 构建弹出控制台窗口；18 个内置服务商（Anthropic / OpenAI / Gemini / DeepSeek / Qwen / MiniMax / Kimi / GLM / 豆包 / 百川 / Yi / SiliconFlow / OpenRouter / Groq / Mistral / xAI / Ollama / 自定义）；逐成员可配服务商、模型、Base URL 与协议，本地服务免密钥；Rust 按协议分发流式请求；用量定价扩展；iOS 26 风格图标与 NSIS 品牌图；版本统一 0.12.0 |
| v0.12.1 | 2026-12-14 | 设置页模型管理：`extraModels` 与「添加模型」胶囊列表；移除 P5 标记与标题栏「圆桌」副标题；BrandMark 内联图标、favicon 与主窗口图标统一；网页版窗口改为打开/关闭切换并强制销毁，设置页轮询状态；版本统一 0.12.1 |
| v0.12.2 | 2026-12-14 | 添加入口可见：收起的成员卡片直接显示「添加模型」按钮，点击展开并聚焦模型输入框；版本统一 0.12.2 |
| v0.13.0 | 2026-12-14 | 模型库：顶部「添加模型」新建任意厂商条目并绑定 Claude / GPT / Gemini 或留空；独立网页版分区移入模型配置；`m-` 凭据 ID；旧配置自动迁移；版本统一 0.13.0 |
| v0.13.1 | 2026-12-14 | 品牌图标统一：RoundtableX 新图标替换全套 PNG / ICO / ICNS / Store / Android / iOS 资源、BrandMark、favicon 与 NSIS 品牌图；版本统一 0.13.1 |
