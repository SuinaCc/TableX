# TableX · 桌面版

把多个 AI 拉进一张圆桌，下发任务，让它们讨论、评审、收敛，最后交付一份可导出的结果；也可以单独私聊。当前是 **v0.14.0**：Tauri 桌面壳已接通，私聊与圆桌都由本机 Rust 进程直连模型服务，也可切到网页版会话；API Key 存入 Windows 凭据管理器，会话、运行历史、交付物与真实用量落本地 SQLite。每个模型就是一位成员，可从 18 个内置服务商中选择（Anthropic、OpenAI、Google Gemini、DeepSeek、通义千问、MiniMax、Moonshot Kimi、智谱 GLM、火山方舟、百川、零一万物、SiliconFlow、OpenRouter、Groq、Mistral、xAI、Ollama 本地与自定义），也可手填 Base URL、模型与协议。支持多圆桌（新建、切换、重命名、删除、拖拽排序，按房间隔离任务与运行）、连续追问、运行历史回看、HTML / PDF 导出、可配置预算与三套主题色、开机自启与 GitHub Release 更新检查。

完整产品定义见 [`docs/PRD.md`](docs/PRD.md)。

## 运行

### 浏览器（开发调试）

要求 Node.js 20+ 与 pnpm。

```bash
pnpm install
pnpm dev
```

打开 http://127.0.0.1:5173 。默认进入上次打开的圆桌；浏览器模式下没有 Rust 凭据与代理，圆桌需先在设置里填好三家 Key 才能开始（本地无鉴权服务可留空）。应用不包含剧本、示例对话或预置交付物，所有对话与运行记录都来自真实模型。

### Windows 桌面版

额外要求：

- Rust stable（MSVC 工具链）
- Visual Studio Build Tools 的「使用 C++ 的桌面开发」组件（提供 `vcvars64.bat` 与 Windows SDK）
- WebView2 Runtime（Windows 11 自带）

先加载 MSVC 环境，再启动 Tauri：

```bat
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
pnpm desktop
```

`pnpm desktop` 等价于 `pnpm tauri dev`。首次编译需要几分钟；之后增量启动。

打包安装程序：

```bat
pnpm desktop:build          # release，CI/干净机器使用
pnpm tauri build --debug    # 本机可用，产物在 src-tauri/target/debug/bundle/nsis/
```

NSIS 打包已配置在 `src-tauri/tauri.conf.json`：安装程序带品牌头部图、侧栏图与自定义图标，按系统语言显示中文或英文界面。**注意**：本开发机上 release 构建在 `tauri-runtime` / `tauri-runtime-wry` 的自定义构建脚本阶段被安全软件拦截（`os error 5`，2026-12-14 复验仍复现，换 target 目录同样复现），因此本机未产出 release 安装包；改用 debug 构建，安装程序位于 `src-tauri/target/debug/bundle/nsis/`，可直接安装或运行 `src-tauri/target/debug/tablex.exe`。首次打包时 NSIS 需从 GitHub 下载，若网络受限可为构建设置 `HTTP(S)_PROXY`。运行期功能与 release 构建一致，仅性能与体积不同。

```bash
pnpm build    # tsc --noEmit + vite build
pnpm preview  # 预览前端生产构建
pnpm test     # Vitest 单测
```

CI 位于 `.github/workflows/ci.yml`：Windows 上运行 `pnpm test`、`pnpm build`、`cargo clippy -D warnings` 与 `cargo build`。

## 连接真实模型

1. 打开右上角设置，或私聊页右上角的模型设置图标。
2. 在「模型与 API」中点击「添加模型」，从「服务商」下拉选择厂商（Anthropic、OpenAI、DeepSeek、通义千问、MiniMax 等 18 个预设，也支持自定义协议与地址）。
3. 填写「名称」；每添加一个模型就新增一位成员，名称即成员显示名。
4. 填入 API Key；模型、Base URL 与协议会按服务商预填，可手动修改。模型输入框右侧点「加入候选」可把任意模型 ID 加入列表。本地 Ollama 或自建服务可留空密钥。
5. 点「测试连接」确认可用，再「保存」。模型卡片可展开继续修改；任意成员可两步确认删除，至少保留一位。
6. 进入私聊，消息会直接请求所选服务商，回复以流式返回。
7. 圆桌会包含所有已配置成员，至少需要一位。进入任一圆桌点击「开始圆桌」，第一位成员主持并依次跑完 4 轮（澄清与计划、独立初稿、交叉评审、收敛与交付）；中途可随时「停止」，已生成内容保留。侧栏内置「产品评审」「代码评审」「读书会」，也可用底部的「新建圆桌」创建自定义房间。
8. 运行结束后可以继续追问：默认由最后一位回答者继续，未配置时回到第一位成员；输入 `@成员名` 可切换。回复流式进入对话，可随时停止。
9. 首 Token 超时会自动中止（API 60s / 网页 120s），已生成内容保留；私聊失败可直接点「重试」。

- 支持随时「停止」，已生成的部分会保留。
- 完成的消息显示输入/输出 Token；错误会区分鉴权、限流、服务端、网络与空响应。
- 同一 provider 的请求在应用内串行执行，私聊、圆桌与追问不会并发驱动同一个会话。
- 每次完成的请求（私聊与圆桌）都会写入本地用量账本，侧边栏按月汇总并估算费用；月度软预算可在设置中修改。
- 连接信息、模型名、私聊记录、圆桌运行历史与交付物保存在本机。

> **密钥安全**：桌面版不再把 API Key 写进 `localStorage`。密钥保存在 Windows 凭据管理器（服务名 `com.tablex.desktop`，条目 `provider:<id>`），前端只保留「是否已配置」和末四位；所有模型请求由 Rust 进程发出，规避浏览器 CORS。浏览器调试模式仍沿用 `localStorage`，仅适合本机自用。

## 网页版聊天（桌面端）

不配置 API Key 时，也可以直接使用 ChatGPT / Claude / Gemini 的网页会话（免费或订阅额度）。网页版按厂商站点绑定，任何使用 Anthropic / OpenAI / Google Gemini 预设的成员都能启用：

1. 设置 →「模型与 API」，展开使用对应厂商预设的成员（Anthropic → Claude、OpenAI → ChatGPT、Google Gemini → Gemini）。
2. 在「网页版聊天」区点醒目的「打开并登录 …」按钮，在该窗口中完成登录并进入一个对话；按钮会随窗口状态变为「继续登录 …」或「已登录」。
3. 打开「网页版聊天」开关并保存。
4. 回到私聊或圆桌发送消息：内容写入该网页窗口的输入框，回复整段同步回 TableX。窗口打开时可用「检测」复查输入框，或「关闭窗口」销毁。

- 网页窗口使用应用共用的 WebView2 配置，登录一次即可；TableX 只驱动输入框与读取回复，不读取或导出 Cookie、密码。
- 网页版仅桌面端可用，依赖各站点现有页面结构；站点改版可能失效，适配集中在 `src-tauri/assets/webchat-adapter.js`，设置页的「检测」用于快速判断输入框是否仍可用。
- 网页请求不产生 Token 用量与费用记录；API 模式仍是主链路，可随时按成员切回。
- 圆桌交付后的追问同样支持网页版成员。

## 桌面架构

| 层 | 职责 |
|---|---|
| React 前端 | 界面、消息流、设置；通过 `@tauri-apps/api` 调用命令 |
| Rust 命令 | `secret_status` / `set_secret` / `clear_secret`；`test_connection`；`stream_chat` / `stop_stream`；`load_chats` / `save_chat`；`record_usage` / `usage_summary`；`list_rooms` / `save_room` / `rename_room` / `delete_room` / `reorder_rooms`；`load_room_task` / `save_room_task` / `load_room_run` / `save_room_run` / `save_room_artifact` / `load_room_run_by_id` / `list_room_runs` / `delete_room_run`；`open_web_chat` / `close_web_chat` / `web_chat_status` / `web_chat_probe` / `web_chat_ask` / `stop_web_chat`；`autostart_status` / `set_autostart` / `check_update` / `open_external` |
| 凭据 | Windows Credential Manager，不落盘到前端存储 |
| 数据库 | `%APPDATA%\com.tablex.desktop\tablex.db`，SQLite WAL，`rooms`、`private_messages`、`usage_events`、`room_tasks`、`room_runs`、`room_artifacts` 表 |
| 网络 | API：`reqwest` + SSE 解析，逐段通过 `Channel<StreamEvent>` 推送；取消令牌支持中途停止。网页版：独立 `webchat-<provider>` 窗口 + 注入适配脚本，Rust 用 `eval_with_callback` 读取页面状态并轮询回复 |

用量账本按「agent + model」聚合到 `usage_events`，侧边栏展示本月与今日估算：单价取自 `src/services/usage.ts` 的内置公开价（USD / 百万 Token），按 `1 USD = 7.2 CNY` 估算。月度软预算默认为 ¥50，可在设置中改为 ¥1–¥100000，仅用于进度条，不代表实际账单。浏览器模式把同一账本存在 `localStorage`。

前端通过 `src/services/platform.ts` 判断运行时：浏览器走原生 `fetch`/SDK 适配器，Tauri 走 Rust 传输层；同一套 UI 与 store 不变。首次从 P3.0 升级时，旧 `localStorage` 中的 Key 会迁入凭据管理器，旧会话会迁入 SQLite，然后清理浏览器存储。

窗口为无边框自绘、内容全出血：窗口本体透明，四角使用 12px 连续曲率圆角（最大化时自动改为直角），因此窗口外不再出现矩形底板，DWM 阴影贴合圆角。标题栏可拖拽，右侧为 Windows 风格的「最小化 / 最大化 / 关闭」按钮，权限在 `src-tauri/capabilities/default.json` 中最小化声明。

## URL 参数

| 参数 | 取值 | 说明 |
|---|---|---|
| `theme` | `system` / `light` / `dark` | 主题覆盖 |
| `transparency` | `reduced` | 关闭玻璃模糊 |
| `motion` | `reduced` | 关闭动效 |
| `view` | `private-claude` / `private-gpt` / `private-gemini`，或圆桌 id（如 `code-review`） | 直达私聊或指定圆桌 |
| `settings` | `1` | 打开设置面板 |

例如：`http://127.0.0.1:5173/?theme=light&settings=1`。

## 本地联调（不消耗真实额度）

`.tmp/mock-ai-server.mjs` 是一个仅用于 QA 的本地 SSE 服务，覆盖 Anthropic / OpenAI / Gemini 三种流式格式与 models 列表：

```bash
node .tmp/mock-ai-server.mjs
```

在设置中把三家 Base URL 分别设为：

| Provider | Base URL |
|---|---|
| Claude | `http://127.0.0.1:8787` |
| GPT | `http://127.0.0.1:8787/v1` |
| Gemini | `http://127.0.0.1:8787/v1beta` |

API Key 可填任意非空值。该服务不属于产品代码，不会打包进构建产物。

网页版可用 `.tmp/mock-web-chat-server.mjs` 联调：

```bash
node .tmp/mock-web-chat-server.mjs
```

然后带环境变量启动桌面端（`TABLEX_WEBCHAT_<PROVIDER>_URL` 可覆盖网页版地址，默认指向真实站点）：

```bash
TABLEX_WEBCHAT_CLAUDE_URL=http://127.0.0.1:8899/ pnpm desktop
```

在设置 →「模型与 API」展开 Claude 的官方模型，在表单内打开网页版窗口并切到网页模式即可测试完整链路。

## 已实现

**v0.14.0 成员即模型**

- 去掉「使用成员」绑定：添加模型就是新增成员，每位成员有独立名称、配置、私聊与圆桌席位。
- 模型卡片改为成员卡片，可改名、展开编辑与两步确认删除；圆桌按已配置成员动态运行，第一位成员主持。
- 下拉框改为自定义选择器，支持键盘导航、点击外部关闭与不被折叠卡片裁切。
- 网页版聊天登录区改为大号主按钮，随窗口状态显示「打开并登录 / 继续登录 / 已登录」，自动检测状态。
- 新增开机自启开关（HKCU Run）与 GitHub Release 自动检查更新（可填 owner/repo，手动检查与下载）。
- 服务商默认模型更新到 2026-12 的最新列表；未配置过的内置成员自动跟随最新默认模型。

**v0.13.1 品牌图标统一**

- 全套应用图标替换为新的 RoundtableX 图标（深色圆角底、银白与靛蓝交叠的 X）：Windows 主窗口、任务栏、安装程序、卸载程序、关于页、标题栏与网页 favicon。
- 由 1024px 源图重新生成 16–512px PNG、多尺寸 ICO、ICNS 与 Windows Store 尺寸。
- 安装程序头部与侧栏品牌图改为深色底 + 新图标，保留 TableX 字样。

**v0.13.0 模型库**

- 设置页改为模型库：「添加模型」按钮新建一条完整模型配置，可选择任意厂商预设（18 个）、模型、Base URL、协议与 API Key。
- 每条模型配置可选择由 Claude / GPT / Gemini 使用，或「不指定」仅保存；同一成员始终只绑定一条模型，换绑时原模型自动释放。
- 网页版聊天设置移入对应模型的配置表单，仅在该模型属于成员自己的厂商时出现；不再单独占一节。
- 模型卡片显示厂商、成员与连接状态，可展开编辑；未指定成员的模型支持两步确认删除。
- 自定义模型使用独立的凭据条目 ID，密钥仍只存 Windows 凭据管理器；旧的三成员配置自动迁移到模型库。

**v0.12.2 添加模型入口可见**

- 每个成员卡片在收起状态直接显示「添加模型」按钮，点击后展开设置并聚焦模型输入框。
- 输入模型 ID 后回车或点表单内的「添加模型」即可加入列表，保存后持久化。

**v0.12.1 设置页与图标收尾**

- 模型设置支持「添加模型」：任意模型 ID 加入会话内的常用模型列表，保存后写入本地配置，可点选或移除。
- 去掉界面中的阶段标记（P5）与标题栏「圆桌」字样；标题栏、关于页改用新图标，网页版也补上 favicon。
- 网页版聊天窗口改为「打开 / 关闭」切换，关闭时强制销毁窗口；设置面板会轮询窗口状态。
- 桌面主窗口显式设置应用图标，任务栏与窗口图标统一为新图标。

**v0.12.0 服务商目录与安装体验**

- 修复桌面端启动时弹出控制台窗口：`main.rs` 改为无条件使用 `windows_subsystem = "windows"`，debug 与 release 构建均为 GUI 子系统。
- 模型设置从固定三家扩展为 18 个内置服务商：Anthropic、OpenAI、Google Gemini、DeepSeek、通义千问（DashScope）、MiniMax、Moonshot Kimi、智谱 GLM、火山方舟（豆包）、百川、零一万物、SiliconFlow、OpenRouter、Groq、Mistral、xAI、Ollama 本地与自定义。
- 每个成员可独立选择服务商、模型、Base URL 与接口协议（Anthropic / OpenAI 兼容 / Gemini）；模型输入带候选列表，自定义服务商可选协议，本地无鉴权服务可留空密钥。
- Rust 侧按协议分发流式请求，鉴权头按协议选择；密钥仍只存 Windows 凭据管理器。
- 用量单价表补充 DeepSeek、Qwen、GLM、Kimi、MiniMax、豆包、百川、Yi、Llama、Mistral、Grok 等模型，未知模型按厂商回退。
- 全新 iOS 26 风格液态玻璃图标（渐变蓝紫粉、圆形桌面与三席），重新生成全套应用图标。
- 安装程序加入品牌头部图与侧栏图、自定义安装 / 卸载图标，LZMA 压缩，默认中文界面。

**v0.11.0 圆桌管理**

- 房间管理面板（侧栏房间行悬停「⋯」）：重命名、上移 / 下移、两步确认删除。
- 拖拽房间行调整顺序，顺序写入 SQLite `rooms.sort_order`，重启后保持。
- 删除会级联清理该房间的任务、运行与交付物；删除当前房间后自动回退到相邻房间并载入其状态；运行中禁止删除当前房间，至少保留一个圆桌。
- 内置房间只在空库时播种，删除后不会在重启时自动复活。
- 命令面板与标题栏跟随重命名结果。

**v0.10.0 多圆桌**

- 侧栏圆桌改为动态列表，内置「产品评审」「代码评审」「读书会」，底部「新建圆桌」可创建自定义房间；房间记录写入 SQLite `rooms` 表。
- 切换圆桌按 `roomId` 加载各自的任务、运行快照、白板、交付物与历史；切换前保存当前房间，回看/刷新不串状态。
- 每个房间独立保存任务与运行记录；侧栏状态、标题栏面包屑与圆桌标题跟随当前房间。运行中禁止切换，结束后自动刷新状态。
- 上次打开的圆桌记入偏好，重启后恢复；浏览器调试模式用分房间的 `localStorage` 键保存。
- 命令面板可切换圆桌或新建圆桌。

**v0.9.0 可靠性与交付体验**

- 按 provider 的并发锁：私聊、圆桌与追问共用一条队列，避免同时驱动同一个 API 或网页会话；等待中的请求可立即取消。
- 连续追问：未点名时沿用上一次回答者，追问上下文累积成多轮；首 Token 超时（API 60s / 网页 120s）自动中止并保留已生成内容。
- 私聊错误可直接「重试」；网页版设置新增输入框健康检测，区分窗口未开、页面未就绪与可发送。
- 检查器「历史」Tab：列出最近运行的状态、交付物、发言数、Token 与费用，可回看或删除；回看中断运行会标记为已停止。
- 交付物新增「导出 HTML」与「打印 PDF」；HTML 为独立 A4 可打印文档。
- 月度软预算可配置（¥1–¥100000）；用量面板按 provider / 模型展示本月费用、Token 与请求数。
- 三套主题色（系统蓝 / 紫罗兰 / 青绿），深浅色自动取对应色值，按钮、图标与进度条同步。
- Vitest 单测覆盖用量、交付物解析与并发锁；新增 Windows CI。

**P5.0 网页版聊天**

- 按成员打开独立的 ChatGPT / Claude / Gemini 网页窗口，复用应用共用的 WebView2 登录态。
- 注入适配脚本驱动页面输入框，Rust 轮询读取回复并以替换事件同步到 TableX；支持停止与关闭恢复。
- `ProviderConfig.mode` 逐成员在 API 与网页会话间切换；私聊与圆桌共用同一条 `streamProvider` 链路。
- 设置面板「网页版聊天」分区、私聊「网页版」标识；网页模式不要求 API Key。

**P4.2 圆桌追问**

- 交付 / 停止 / 出错后，输入框直接进入追问模式；默认 Claude 回答（v0.9.0 起未点名时沿用上次回答者），`@GPT` / `@Gemini` / `@Claude` 切换成员。
- 追问上下文包含任务、已交付物摘要与最近讨论；回复流式进入同一对话，支持停止，空白占位会自动移除。
- API 模式计入 Token 预算、运行费用与用量账本；网页版模式与圆桌一致跳过计费。追问随运行快照持久化。

**P4.1 真实圆桌编排**

- 默认即真实圆桌：4 轮流水线（澄清与计划 → 独立初稿 → 交叉评审 → 收敛与交付），主持人 Claude 串行调度，GPT / Gemini 分别从体验与技术的视角发言。
- 逐字流式输出、成员运行态、工具活动与交接、阶段进度、回复引用；中途「停止」保留已生成内容，预算耗尽自动停止。
- 白板由任务目标/约束初始化，并从评审与交付结果推导分歧、决策、待办。
- 最后一轮输出解析为 Markdown 交付物：标题、摘要、分节，可导出 `.md`、复制，并写入 `room_artifacts`。
- 任务可编辑（标题、目标、交付物、约束、Token 预算），保存后下一次运行生效；任务标题进入侧边栏与检查器。
- 运行快照（状态、事件、白板、交付物、Token、费用）节流写入 SQLite；重启后恢复。若上次运行在关闭时中断，会标记为「已停止」并附说明。
- 圆桌请求同样记入 `usage_events`（`source = room`），运行费用与月度用量同步。

**P4.0 真实用量账本**

- 每次完成的私聊请求写入 SQLite `usage_events`，按 agent + model 聚合输入/输出 Token。
- 侧边栏展示本月估算费用、软预算进度、模型数与今日费用；页面重载和重启后保持。
- 单价表与汇率集中在 `src/services/usage.ts`，未知模型回退到 provider 默认价，不会出现空值。
- 浏览器模式使用 `localStorage` 账本，桌面模式以 SQLite 为准。

**P3.1 Tauri 桌面壳**

- 无边框透明窗口（12px 圆角 + 连续曲率，最大化自动直角）、自绘 Windows 风格窗口按钮、拖拽区、最小化/最大化/关闭；窗口尺寸与最小尺寸约束。
- Windows 凭据管理器保存 API Key，前端只拿掩码与状态；保存、替换、移除均可用。
- Rust 侧 Claude / GPT / Gemini 流式代理：SSE 解析、用量回传、错误映射、取消令牌、请求 ID 注册表。
- 设置页连接测试走 Rust；Tauri 模式不再要求前端持有明文 Key。
- 私聊会话写入 SQLite（WAL），启动时恢复；首次运行自动迁移 P3.0 的浏览器存储。
- 运行时自适应：同一份前端可在浏览器与 Tauri 中运行，按环境切换传输层。

**P3.0 真实私聊**

- 三家 provider 适配器：Claude 官方 SDK；GPT / Gemini 原生 SSE；统一 AbortSignal、usage 与错误模型。
- 模型设置：API Key、模型 ID、Base URL、连接测试、保存/移除、掩码与状态。
- 私聊：流式消息、思考态、停止并保留部分结果、错误分类与设置入口、Token 用量、自动滚动。
- 侧边栏私聊预览与时间随最新消息实时更新。

**P1/P2 圆桌与视觉**

- 圆桌主流程：4 轮讨论、主持人、并行输入、白板、预算、交付物、结束。
- 成员运行态、工具活动/交接流、运行遥测、@ 提及、回复引用与跳转、轨迹 Tab。
- 检查器：任务、轨迹、白板、交付物；导出 Markdown、复制。
- 指挥面板（`Ctrl/⌘ K`）、全局快捷键、主题/透明度/动效降级。
- Liquid Glass 设计系统：透镜模糊（backdrop-filter blur + 高饱和 / 微提亮）、自适应色调、上沿镜面高光与四周收边、壁纸光斑与噪声；玻璃只用于标题栏、侧栏、检查器、输入区和浮层，内容卡片保持清晰且不做玻璃叠玻璃；「减少透明度」一键回到实色面板。

## 快捷键

| 快捷键 | 作用 |
|---|---|
| `Space` | 开始 / 停止圆桌（焦点不在输入框或按钮时） |
| `Ctrl/⌘ K` | 打开 / 关闭指挥面板 |
| `↑` `↓` | 在指挥面板中选择命令 |
| `Enter` | 执行选中的命令 / 发送私聊消息 |
| `Shift+Enter` | 私聊消息换行 |
| `Esc` | 关闭指挥面板 / 设置 |

## 暂未实现（按 PRD 阶段）

- 附件、语音、MCP、账号与同步暂不在近期范围。
- 网页版聊天依赖站点 DOM，未做选择器版本管理与自动更新；真实站点的登录态与改版兼容需在实际账号环境验证。
- 追问可连续多轮，但不会自主发起成员讨论，也不会重新生成交付物。
- 交付物暂只导出 Markdown / HTML 与打印 PDF，未做 Word 导出与在线编辑。
- 侧边栏费用是「内置公开单价 × 固定汇率」估算，不代表厂商账单，也不支持导入账单。
- 窗体玻璃由 CSS `backdrop-filter` 实现，未启用 Windows 原生 Mica / Acrylic；玻璃折射的是应用内的壁纸光斑，而不是桌面壁纸。
- 安装包未做代码签名，尚未接入自动更新；macOS 打包未验证。
