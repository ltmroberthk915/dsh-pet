# AI 姐妹形象替换 · 侦查报告与完整方案（第一步，尚未改动任何形象）

> 状态：**仅侦查，未替换、未改动现有素材与默认形象。**
> 日期：2026-12-01 · 仓库：`dsh-pets-multiworkers` v1.5.1（当前工作目录）
> 上游参考：`linyucion/dsh-pet-ai-sisters` v4.3.0（已真实抓取并本地克隆校验）

---

## 0. 一句话结论

上游 16 位"AI 姐妹"是**独立 Pet Pack**（`pet/<id>-config.json` + `272` 段 `.webm` + `64` 张贴纸），
它复用 `PC2005-cloud/dsh-pet` 的 **webm 视频桌宠引擎**；而本仓库是**另一套 frames2d/sprite2d 图像序列引擎**，
且是**一池多宠 + 每会话配色**的形态。

因此这不是"换图片"而是**换引擎形态**。核心矛盾有四条：

1. **视频 vs 图像序列**：本仓库渲染器只认 `.webp/.png/.gif/.jpg` 帧序列（`manifest-v2.ts:404`），
   全仓 `webm` 命中数为 **0**。要接上游素材必须**转帧**。
2. **单形象 vs 每会话形象**：上游"每人一个 pet id、手动选一个"；本仓库是**一次只选一个 pet id，
   再按模型给每个会话上色**（`service.ts:1175` 只有一个全局 `pet`，`session-colors.ts` 只换配色）。
   你要求的"按厂商匹配默认形象"= **新增"每会话形象"维度**，比换图大一档。
3. **帧数天花板**：本仓库硬限制**单轨最多 64 帧**（`manifest-v2.ts:401`、schema `maxItems: 64`），
   而上游一段动作是 **120–129 帧 @24fps**。原样搬运会直接校验失败。
4. **tok/s 帧率公式**：本仓库的 `tickFps = clamp(1, k×tok/s + b)` **无上限**，只作用于跑动轨；
   播放 FPS 与素材采样率**解耦**，但**循环周期 = 帧数 ÷ FPS**——
   所以抽帧密度直接决定高 tok/s 下是"自然跑动"还是"频闪"。这一条我上一版判断错了，已在 §2.2.1 用
   k=1、b=-60 的真值重算。

以下逐项给出实测证据、可选方案与代价。

---

## 1. 现状侦查（本仓库）

### 1.1 引擎与素材

| 项 | 实测 |
| --- | --- |
| 渲染器种类 | `sprite2d` / `live2d` / `frames2d`（`manifest-v2.ts:34`） |
| 图像扩展名白名单 | `.webp .png .gif .jpg .jpeg`（`manifest-v2.ts:404`、`routes.ts:62`） |
| 代码中 `webm/mp4/video` | **0 命中** |
| 单轨帧数上限 | **64**（`manifest-v2.ts:401`，schema `maxItems: 64`） |
| 单 track 时长范围 | 16–5000 ms/帧（`manifest-v2.ts:402-403`） |
| 资源单文件上限 | image 20 MB / manifest 64 KiB / model 32 MB（`routes.ts:45-52`） |
| 内置形象 | `whale-girl-refined`（sprite2d 32列图集）、`miku`（frames2d 25 轨）、`blue-whale-business`（sprite2d 8列） |
| 打包白名单 | 只发 `whale-refined / miku / blue-whale-business / decorations`（`package.json:47-50`） |
| 磁盘上另有 | `whale / ouo-neko / blue-throated-bee-eater`（未打包，仅 `local-upgrade` 测试用） |
| 体积 | `miku` 237.1 MB / `whale-refined` 57.0 MB（工作区实测） |

### 1.2 默认形象与"按模型分形象"的真实机制

```
service.ts:1175   pet: { id: entry.id, ... }        ← 全局唯一选中形象
service.ts:1043   const entry = this.activeEntry()  ← 所有 companions 共用同一个 entry
service.ts:1060   animation: boundAnimation(entry.id, state), color: this.sessionColor(id)
```

- **形象 = 全局单选**（`/api/pet/set-pet` → `ledger.setPetId`）。
- **每会话只有颜色**：`session-colors.ts` 的 `modelPalette()` 把模型名映射到 5 个调色板
  （`ds/gpt/claude/kimi/glm`），再用 `chooseSessionColor()` 做去重与色相偏移。
- 结论：**"不同模型不同默认形象"目前不存在**，只有"同一形象换配色"。这正是本次要新增的维度。

### 1.3 tok/s 与动画频率（现状，已逐条核对）

`animation.ts`：

```ts
tickFps(tok/s) = clamp(1, slope × tok/s + intercept)   // 默认 slope=1/6, intercept=6；无上限
effectiveFps(display, rate) = mode==='native' ? undefined : (mode==='tick' ? tickFps(rate) : animationFps)
playbackFrameDuration(track, nativeMs, runFps, runLimit, actionFps) =
    track ∈ {running-right, running-left} ? max(1000/runFps, 1000/runLimit)   // 只有这两条吃 tok/s
  : actionFps > 0 ? 1000/actionFps : nativeMs                                // 其余保持原生时长
```

**关键限制（决定了本次改造的边界）：**

- `retimeTracks` / `playbackFrameDuration` 的 tok/s 换速**只对 `running-left` / `running-right` 生效**；
  `idle/thinking/tool/review/…` 的动作轨跑原生 `frameMs`。
  已用 `playbackFrameDuration` 逐轨实测：传入 114 FPS，只有这两个轨名返回 8.77 ms，
  `idle/running/review/waiting/jumping/failed/waving/thinking/tool/work` 全部原样返回 125 ms。
- `frames2d.ts:375` 的 `frameDuration()` 同样按 `track` 分派，逻辑一致。
- 也就是说：**"频率与 tok/s 映射"今天只在"跑动"这一条轨上成立**，并非全动画。
- `runFpsLimit`（截图里的"限制左右跑动帧率"）是**下限**约束（`max`），只会拖慢不会加快；
  目前**没有上限**，公式算出 440 FPS 也会照请求（详见 §2.2.1 第 3 条）。

### 1.4 气泡与状态钩子（现状全量）

`event-projection.ts` 消费的 DSH 事件 → 相位：

| DSH 事件 | 相位 | 气泡文案来源 |
| --- | --- | --- |
| `turn/start` | `waiting` | `voice.scene('prepare')` |
| `step/start` | `waiting` | `voice.scene('waiting')` |
| `agent/assistant-stream` reasoning-delta | `thinking` | `voice.scene('thinking')` |
| `agent/assistant-stream` text-delta | `review` | `voice.scene('review')` |
| `agent/assistant-stream` tool-call-delta | `tool` | `voice.tool(name, hint)` |
| `tool/call` | `tool`（`ask/subagent` → `waiting`） | `voice.tool()` + `whisper` |
| `tool/result` | `thinking` / `failed` / `tool` | `voice.scene('toolResult' / 'toolFailed')` |
| `assistant/message` | `review` | `voice.scene('review')` |
| `turn/end: completed` | `done` | `voice.scene('done')` |
| `turn/end: error` | `failed` | `voice.scene('failed')` |
| `turn/end: max-tokens` | `failed` | `voice.scene('maxTokens')` |
| `turn/end: interrupted` | `failed` | `voice.scene('interrupted')` |
| `turn/end: blocked` | `waiting` | `voice.scene('blocked')` |
| `turn/end: aborted` | `idle` | 无气泡 |

配套：
- `STATUS_SCENES` 11 个场景池（`chatter.ts:205`）、`TOOL_CATEGORIES` 18 个工具族（`chatter.ts:211`）、
  `WHISPER_CATEGORIES` 10 类碎碎念 + `WHISPER_RESULTS` 3 类结果（`chatter.ts:549-555`）。
- 气泡形态：`sessions[]`（每会话一泡，上限 12）、`whisper`（碎碎念 TTL 8 s）、
  `bubbleOnly`（纯气泡模式）、`announcement`（兄弟插件余额/额度泡，`announce.ts`）、
  `decoration`（气泡装饰条，M5）。
- 相位枚举：`ActivityPhase = idle | waiting | thinking | tool | review | done | failed`（`state.ts:14`）。

---

## 2. 上游侦查（`linyucion/dsh-pet-ai-sisters` v4.3.0）

### 2.1 形态与规模（实测）

| 项 | 实测 |
| --- | --- |
| 性质 | **Pet Pack + Bundle 插件**，不是渲染器；`index.js` 只做"装素材 + 热重载 + 右键菜单" |
| 角色 | **16 位**，每人 17 段动作 + 4 张贴纸 + avatar + config |
| 素材总量 | `272` 段 `.webm` = **119.6 MB**（API tree 实测）；`97` 张 `.png` = **17.0 MB** |
| 单角色 | 3.9 – 10.6 MB（`doubao` 3.9 MB ↔ `grok` 10.6 MB） |
| 视频规格 | `640×360`、`VP9`、**24 fps**、**VP9-alpha**（`alpha_mode=1`，需 `libvpx-vp9` 解码） |
| 单段帧数 | **96–129 帧**（17 段合计 2060 帧/角色） |
| 动作词表 | 16 人**完全一致**（17 个动作名，逐集合比对 = 1 种） |
| 角色美术 | 二头身、`foot_y≈330`、身高 267 px（`claude-fish`/`qwq` 254 px） |
| 贴纸 | `320×320` RGBA |
| 许可 | **MIT**（`Copyright (c) 2026 linyucion`）→ 可合规移植，需保留署名 |

**实拍验证**（本次解出各部待机原画合成，见 [角色对照图](sisters-roster-sheet.png)）：

![16 位姐妹中的 8 位待机原画与模型对应](sisters-roster-sheet.png)

8 位主要角色的实际形象与模型身份清晰可分（紫发猫耳=Gemini、白发龙角=GPT、橙发=Claude、
银蓝=Kimi、黑发狼耳=GLM、蓝紫=Qwen、栗棕短发=豆包、银绿=CUDA），
**彼此差异明显、不靠配色区分**——这正是比我们"同一鲸鱼娘换 5 套色"更强的地方。

角色与模型厂商对应（上游设定）：

| 模型/厂商 | 角色 id |
| --- | --- |
| Google Gemini | `gemini` |
| OpenAI GPT | `chatgpt` |
| Anthropic Claude | `claude` / `claude-opus` / `claude-fish` |
| Moonshot Kimi | `kimi` |
| 智谱 GLM | `glm` |
| xAI Grok | `grok` |
| 阿里 Qwen | `qwen` / `qwq` |
| 字节豆包 | `doubao` |
| 腾讯元宝 | `yuanbao` |
| NVIDIA CUDA | `nvidia` |
| 微软/GitHub Copilot | `copilot` |
| MiniMax 海螺 | `minimax` |
| 百度文心 | `ernie` |

### 2.2 上游**没有** tok/s → 动画频率映射（是我们的差异点，必须保留）

在 `PC2005-cloud/dsh-pet` 全量源码里检索 `tokensPerSecond` / `decodeTokens` / `playbackRate`
作为"节拍源"的用法 → **0 命中**。上游的 `playbackRate` 只出现在拖拽/抛掷物理（`motion.ts` 的速度量）。

- **"动画频率与 tokens/s 1:1 映射"是本仓库独有的能力**，上游没有；移植过程中不能丢。
- 上游是"固定 24fps 原生播放"，我们是 `tick` 模式"随 tok/s 变快变慢"。

### 2.2.1 帧率公式实测（按用户实际参数 k=1、b=-60 跑的真值）

`tickFps(tok/s) = clamp(1, k × tok/s + b)`，**没有上限**（源码注释"no imposed FPS limit"，
实测 `tickFps(1e7, 1, -60) = 9,999,940`，远未触及 `Number.MAX_VALUE`）。

| tok/s | FPS | ms/帧 | 43 帧循环 | 62 帧循环 | 60Hz 屏幕实际可见 |
| --- | --- | --- | --- | --- | --- |
| 0–60 | **1.0** | 1000 | 43.0 s | 62.0 s | 1 FPS（几乎静止） |
| 61 | 1.0 | 1000 | 43.0 s | 62.0 s | 1 FPS |
| 80 | 20.0 | 50.0 | 2.15 s | 3.10 s | 20 FPS |
| 100 | 40.0 | 25.0 | 1.07 s | 1.55 s | 40 FPS |
| 120 | 60.0 | 16.7 | 0.72 s | 1.03 s | 60 FPS |
| 150 | 90.0 | 11.1 | 0.48 s | 0.69 s | **60 FPS（封顶）** |
| 174 | **114.0** | 8.77 | 0.38 s | 0.54 s | **60 FPS（封顶）** |
| 250 | 190.0 | 5.26 | 0.23 s | 0.33 s | **60 FPS（封顶）** |
| 500 | 440.0 | 2.27 | 0.10 s | 0.14 s | **60 FPS（封顶）** |

**四条实测结论（推翻了我上一版的错误判断）：**

1. **抽帧不会降低可播放 FPS。** 播放 FPS 由公式决定，与素材采样率**解耦**；
   8fps 抽帧的序列照样能被要求以 114 FPS 播放（每帧 8.77 ms）。
   上一版写的"可播放上限从 24fps 降到 8fps"是**错的**，已删除。
2. **帧数是循环周期的分母，这才是真问题。** `循环周期 = 帧数 ÷ FPS`。
   同一动作 124 帧源：
   - `every4` → 31 帧 → 114 FPS 下 **0.52 s** 循环（正常跑动）
   - `every3` → 42 帧 → **0.70 s**
   - `every2` → 62 帧 → **1.03 s**
   - `every1` → 124 帧 → **2.07 s**（但超 64 上限，不能用）
   → **帧数越少，高 tok/s 下循环越快、越像频闪**。这是抽帧策略必须参与公式设计的原因。
3. **60 Hz 屏幕才是真正的可见上限。** 公式算 114/190/440 FPS 都会请求超过屏幕刷新率，
   桌面/浏览器合成器只能显示 60，并且会白白解码帧（锯齿与抖动）。建议在 P4 加
   `animationRunFpsCeiling`（默认 60），与现有 `animationRunFpsLimit`（下限约束）配对。
4. **低 tok/s 端有个断崖。** k=1、b=-60 时，`tok/s ≤ 60` 全部夹到 **1 FPS**——
   也就是"几乎静止不动"。这是**现有设计在用户参数下的真实表现**，不是本次移植引入的；
   但换成 43/62 帧后，1 FPS 下循环要 43–62 秒，观感上等同"卡住"。P4 应给个
   `animationRunFpsFloor`（默认建议 8），与截图里的"截距 b"配合使用。

**基准参数建议**（P1 落地时写进 manifest 的 `defaultFrameMs`，让默认观感对齐）：

| 目标观感（174 tok/s，60Hz 封顶） | 需要帧数 | 对应抽帧 | 64 帧合规 | 体积/角色 |
| --- | --- | --- | --- | --- |
| 0.3 s 循环（急促） | 34 | every4 | ✅ | 7.6 MB |
| 0.5 s 循环（轻快） | 57 | every2.2 | ✅ | ~11 MB |
| **0.7 s 循环（自然跑动）** | **42** | **every3** | **✅** | **7.6 MB** |
| 1.0 s 循环（沉稳） | 62 | every2 | ⚠️ idle 跑 65 帧需裁 1 帧 | 11.4 MB |

→ **推荐 `every3`（42 帧）**：在 174 tok/s 下 0.70 s 一个循环，最接近"跑步"的观感，
且 64 帧上限 0 超标、体积 7.6 MB 最小。

### 2.2.2 和现有形象横向对比（结论出乎意料：移植是改善）

同样在 174 tok/s（k=1、b=-60，公式 114 FPS，屏幕封顶 60 FPS）下：

| 形象 | 跑动轨帧数 | 循环周期 | 每秒循环次数 | 观感 |
| --- | --- | --- | --- | --- |
| 鲸鱼娘（精致版）`running-right` | **8** | **0.13 s** | 7.5 | ★ 高频重复=抖动 |
| MIKU `running-right` | **8** | **0.13 s** | 7.5 | ★ 高频重复=抖动 |
| AI 姐妹 every4 | 31 | 0.52 s | 1.9 | 正常 |
| **AI 姐妹 every3** | **42** | **0.70 s** | 1.4 | **正常跑动** |
| AI 姐妹 every2 | 62 | 1.03 s | 1.0 | 正常 |

**关键判断**（两处都按 60Hz 封顶后的真实呈现算）：

现有形象只有 8 帧，在用户的高 tok/s 参数下**每 0.13 秒就把整个动作重复一遍**（7.5 次/秒）。
一帧只有 16.7 ms，正好等于 1 个屏幕刷新——也就是**每一帧都被迫在下一帧到来前就换掉**，
中间没有过渡帧可看，观感是"原地高频抖动"而不是"在跑"。

移植成 42 帧后，同一 FPS 下**每帧仍是 16.7 ms（1 个刷新）**，但循环变成 0.70 s（1.4 次/秒），
观众能看清完整的迈步过程——**这是改善，不是退步**。

> 注意这里的关键机制不是"每帧占几个刷新"（封顶后恒定 1.00），
> 而是**帧数决定这段动作多久重复一次**。帧数太少 = 高频重复 = 频闪。
> 所以"帧数多"在 tok/s 公式下是**优点**，64 帧上限才是真正的敌人。

### 2.3 上游的"状态钩子"——**它确实比我们丰富的地方**

上游 `host/work-status.ts` 定义 **6 档工作状态**，索引与 `animations.events.workStatus` 数组严格对齐：

```ts
WORK_STATUS_STATES = ['thinking','working','result','waiting','success','error']
thinking ← turn/start
working  ← tool/call
result   ← tool/result
waiting  ← approval/asked        ← ★ 我们没有
success  ← turn/end completed（且区分 goal 续跑轮）
error    ← turn/end error/max-tokens/timeout
```

气泡槽位（`bubble-slots.ts`，**8 槽位 + 严格优先级**）：

```ts
type BubbleSlot = 'todo' | 'work-terminal' | 'whisper' | 'balance' | 'env' | 'work' | 'none'
优先级：todo > work-terminal > whisper > balance > env > work
```

对照我们的能力，**上游比我们多 / 我们缺的状态钩子**：

| # | 上游钩子 | 依据 | 我们是否已有 | 价值 |
| --- | --- | --- | --- | --- |
| 1 | `approval/asked` → `waiting`（等你批准） | `host/work-status.ts:85` | ❌ 全仓无 `approval` 命中 | **高**：等待批准与"等模型"混在一起，会误报 |
| 2 | `todo/write` → 取 `in_progress` 待办做「当前任务」气泡 | `host/work-status.ts:112` `currentTaskFromTodo` | ❌ 全仓无 `todo/write` 命中 | **高**：气泡能显示"正在做哪一件事" |
| 3 | goal 续跑轮判定（`user/message.source.kind==='goal'` + `update_goal` 收尾） | `host/work-status.ts:32-91` | ❌ | **中高**：自动续跑轮的中间轮不庆祝，收尾轮才 success |
| 4 | `working → result` 抖动压制（5 s 内不来回切，防动画从头重播） | `work-status-bridge.ts:21` | ❌ 我们每事件即切换 | **中**：工具秒回时动画会抽搐 |
| 5 | 终态气泡独占（`work-terminal` 只活 10 s，不让位） | `bubble-slots.ts:66-72` | ⚠️ 我们有 `celebrateMs/failureMs=2400`，但会被后续事件覆盖 | **中** |
| 6 | `whisper` 碎碎念优先级低于终态 | `bubble-slots.ts` | ✅ 我们有 whisper（TTL 8 s） | 已有 |
| 7 | `balance` 余额气泡（可翻页） | `client/bubble.ts` | ⚠️ 我们只有 `announce.ts` 的插件推送 | **低**（要看装不装 dsh-usage） |
| 8 | `env` 天气/环境气泡 | `shared/env-view.ts` | ❌ | **低**（与形象替换无关） |
| 9 | 宠物菜单"更多"外部控制 API（`/menu/item`、`/anim`、`/broadcast`、`/position`） | `index.js:274-305` | ❌ 我们无这些路由 | **中**：上游 5 个"破壁互动"全靠它 |
| 10 | `llm/retry`、`compaction/*`、`step/end` | 上游也未投影 | ❌（双方都没有） | 可选 |

**已确认为"两边都缺"、但本仓库事件表里存在的钩子**（可顺手补）：
`approval/asked`、`approval/decided`、`todo/write`、`goal/change`、`model/selection`、
`session/title`、`compaction/start|end`、`llm/retry`、`workspace/changes`、`subagent/catalog`
（来源：`@deepseek-ai/dsh-session/lib/types/known-event-types.js` 实测枚举）。

---

## 3. 硬约束实测（决定方案可行性）

### 3.1 帧数天花板 —— 最大的阻塞项

```
manifest 校验：frames.length > 64 → 直接 error（manifest-v2.ts:433）
schema：frames2d.tracks.*.frames.maxItems = 64
上游单段：96–129 帧
```

→ **原速 24fps 直搬 → 17 条轨全部超限 → manifest 被拒 → 形象直接不出现。**

### 3.2 转帧体积实测（真实跑数，非估算）

以 `claude` 全套（17 段 / 2060 帧 / 6.7 MB webm）为样本，`crop=216×296` 去黑边后编码 WebP：

| 抽帧 | 采样率 | 帧/段（最大） | 每角色 | 16 角色合计 | 超 64 帧段数 |
| --- | --- | --- | --- | --- | --- |
| every1 | 24fps · w160 · q80 | 129 | **26.2 MB** | 418.8 MB | **17/17 超标** |
| every1 | 24fps · w128 · q80 | 129 | 19.2 MB | 306.4 MB | **17/17 超标** |
| every2 | 12fps · w160 · q80 | 65 | 13.1 MB | 209.0 MB | 1/17 超标（idle 65） |
| every2 | 12fps · w128 · q78 | 65 | 9.3 MB | 148.0 MB | 1/17 超标（idle 65） |
| every2 | 12fps · w144 · q80 | 65 | 11.4 MB | 182.0 MB | 1/17 超标（idle 65） |
| **every3** | **8fps · w144 · q80** | **43** | **7.6 MB** | **122.1 MB** | **0/17 ✅** |

对照：现有 `miku` 237.1 MB、`whale-refined` 57.0 MB。→ 16 角色全量 **+122 MB**（every3）或 **+182 MB**（every2）。
every2 唯一超标的是 `待机呼吸休闲`（129 帧 → 65 帧），**裁 1 帧即可合规**，不是硬阻塞。

> 注意：这里的 "12fps / 8fps" 只是**素材采样率**，不是可播放 FPS 上限。
> 播放 FPS 完全由 §2.2.1 的公式决定，与采样率解耦。

### 3.3 渲染/运行时约束

- `frames2d.ts:227` 解码缓存上限 **32 MB**、`FRAME_POOL_LIMIT = 8` 并发、`PREFETCH_AHEAD = 12`。
  → 单个角色 43 帧 × 局部尺寸完全放得下；但**多宠同屏 16 只**会各自持有一份缓存。
- 桌面端 CSP 已允许媒体与图片：`img-src 'self' data: blob:; media-src 'self'`（`pet-main.js:14`），
  **不阻碍**未来若加 `<video>`。
- 资源路由 MIME 表**没有 `.webm`**（`routes.ts:103-110`）→ 若要直接播 webm 必须新增 MIME 与扩展名白名单。
- 命中区域是**实测多边形**（`pet-hit-envelopes.generated.ts`），新形象需重新生成，否则点不到/误点。

### 3.4 转帧耗时与解码内存（实测补充）

用 `claude` 全套跑 every3 / w144 / q80 管线：

| 指标 | 实测 |
| --- | --- |
| 单角色转帧耗时 | **6.8 s**（17 段 / 692 帧） |
| 16 角色预计 | **≈ 110 s**（线性外推，可并行再压） |
| 解码后单帧 | 144×213 RGBA ≈ **113 KB** |
| 单角色全解码 | **74.9 MB**（> 仓库 32 MiB 缓存上限） |

→ 缓存上限 32 MiB 只能装约 **295 帧**，而单角色 692 帧。
实际不会有问题，因为 `PREFETCH_AHEAD=12` + `trimFrames` 只保留"正在播 + 即将播"的帧；
但**多宠同屏 16 只**时是 16 份独立 32 MiB 上限，需在 P1 阶段用真实设备验收内存曲线。

### 3.5 透明边缘实测

已解出一帧（VP9-alpha 正确解码，129 帧无残留）并合成白/深两底色：

- 白底与深底均**无白边、无黑边、无抠像残渣**，角色外围为柔和抗锯齿。
- 与 README 声称的"双色幕 + 连通域防溢色"一致。

---

## 4. 方案（四选一，含推荐）

### 4.0 动作映射表（上游 17 个动作 → 本仓库轨道，已 1:1 对完）

上游 16 人共用同一套 17 个动作，正好能把本仓库的相位 + gameplay 轨道铺满，
**没有一条动作用不上，也没有一个相位没素材**：

| # | 上游动作 | 落点（本仓库） | 类型 |
| --- | --- | --- | --- |
| 1 | `待机呼吸休闲` | `phases.idle` | 相位 |
| 2 | `东张西望` | `phases.waiting` | 相位 |
| 3 | `认真写代码` | `phases.thinking` / `phases.tool` / `phases.review` | 相位（可复用） |
| 4 | `轻快小跑` | `phases` 跑动轨（`running-left/right` 走同一套） | 相位 |
| 5 | `点击回应-开心跃动` | `phases.done` | 相位 |
| 6 | `委屈叹气冒汗` | `phases.failed` | 相位 |
| 7 | `点击回应-元气挥手` | `waving`（`waveKey` 触发） | 交互 |
| 8 | `被鼠标拖拽悬空反馈` | `gameplay.dragState` | 交互 |
| 9 | `睡觉-开始` | `gameplay.sleep.state` | 玩法 |
| 10 | `睡觉-循环` | `gameplay.sleep` 循环 | 玩法 |
| 11 | `睡觉-起来` | `gameplay.sleep.wakeState` | 玩法 |
| 12 | `招牌特技-个人秀` | `gameplay.idleDirector.acts` | 玩法 |
| 13 | `敲敲玻璃求关注` | `gameplay.idleDirector.acts` | 玩法 |
| 14 | `钻文件夹探头` | `gameplay.idleDirector.acts` | 玩法 |
| 15 | `坐姿悠闲晃脚` | `gameplay.idleDirector.acts` | 玩法 |
| 16 | `悠闲小憩摸鱼` | `gameplay.idleDirector.acts` | 玩法 |
| 17 | `认真写代码`（复用） | `gameplay.work.state` | 玩法 |

**关键结论**：本仓库的 `gameplay` 引擎（`gameplay.ts`，含 `idleDirector` / `sleep` / `work` /
`dragState` / `touch` / `shop`）**正好能吃下上游那 5 个"日常/摸鱼"动作**，
上游 README 里那些"右键 → 动作 → 某段动画"的体验可以原样复刻，不需要新引擎。

> 需要注意的是：上游的**"破壁互动"4 段**（坐姿晃脚 / 抱云朵小憩 / 敲玻璃 / 钻文件夹）
> 原本由外部 HTTP 接口 `/anim` 触发；在本仓库里它们应接进 `idleDirector.acts` 与
> `gameplay.modes`，而不是外部 API（除非同时做 §2.3 第 9 项）。

### 方案 A：**帧序列移植 + 每会话形象分发**（推荐）

把上游 webm **转成本仓库 frames2d 帧序列**，新增"每会话按模型选形象"的分发层，鲸鱼娘降级为保留项。

**A1 素材管线**
1. `libvpx-vp9` 解 alpha → `crop=216×296` → `scale=144` → 抽帧（`select='not(mod(n,3))'`，即每 3 帧取 1，素材采样率 8fps）。
2. `cwebp -q 80` 编码，命名 `<track>_<index>_<ms>.webp`（走 `registry.ts:730` 的 `_<ms>` 时长后缀）。
3. 每角色产出 17 轨 / **≤43 帧/轨**（实测 0 超标）。
4. 生成 `pet.json`：`renderer: "frames2d"`，`phases` 映射 7 个 `ActivityPhase`。
5. 生成命中多边形（复用 `scripts/build-hit-envelopes.py`）。

**A2 每会话形象分发（核心新增）**
- 新增 `account-sisters.ts`：`modelPalette()` 的同构函数 `modelPetId(model, provider)`，
  把模型名映射到 16 个角色 id（映射表见 §5）。
- `service.ts:1043` 的 `activeEntry()` 增加"按会话解析"分支：`entryForSession(sessionId)`。
- `PetCompanionView` 增加 `petId` 字段；`PetGroupEntry` / `pet-main.js` 按 `c.petId` 取定义而非全局 `pet.id`。
- 持久化：`ledger.snapshot.sessionPets`（`sessionId → petId`），与 `sessionColors` 同形同寿命。
- 兜底：未知模型 → 用户选定的主形象（默认 = Gemini酱，或用户自选）。

**A3 默认形象切换**
- `defaults.ts` 的 `DEFAULT_PET_ID` 从 `whale-girl` 改为 `gemini`；
  `registry.ts:1191` 的 `singlePet` 兜底同步改。
- `whale-girl-refined` **完整保留**在 registry 与设置项里，只是不再是默认。

**A4 频率映射（tok/s）**

- 保持现有语义：**跑动轨**（`running-left` / `running-right`）随 tok/s 变速，其余轨原生时长。
  已实测确认：喂进 `playbackFrameDuration` 的轨道名只有这两个会返回公式值，
  `idle/running/review/waiting/jumping/failed/waving` 一律返回原生 `frameMs`。
- 抽帧率**不影响**可播放 FPS（见 §2.2.1 第 1 条），所以**不需要为此改引擎**。
- 但要在 P4 补三个可调项，让公式在真实参数下可控：
  | 新增项 | 作用 | 建议默认 |
  | --- | --- | --- |
  | `animationRunFpsCeiling` | 封顶，避免请求超过屏幕刷新率后白解码 | 60 |
  | `animationRunFpsFloor` | 兜底，避免低 tok/s 时夹到 1 FPS 像卡死 | 8 |
  | `animationFramesPerCycle` | 只读诊断，显示"当前字形象 43 帧 → 该 FPS 下循环 0.5 s" | — |
- 若要做"全轨随 tok/s"（思考/回答也变速），再加 `tickAllTracks` 开关；
  这会改变现有观感，默认关闭。

**代价**：+122 MB（16 角色，every3）或 +182 MB（every2）；转帧 ~7 秒/角色，全量 ~2 分钟。

---

### 方案 B：新增 `frames2d` 的 `video` 变体（原生 24fps，改引擎）

给 `manifest-v2` 增加 `renderer: "video2d"`（或 `frames2d.tracks[].video`），用 `<video>` + VP9-alpha 直接播上游原始 `.webm`。

**要动的面**：`manifest-v2.ts`（新 kind + 校验）、`contracts/*.schema.json`（drift 锁测试）、
`registry.ts`（servable + 体积上限）、`routes.ts`（MIME + 扩展名）、`client/renderers/`（新渲染器）、
`desktop/pet-main.js`（CSP 已允许 `media-src`）、`PetRendererSwitch`、`pet-hit-envelopes`。

**优点**：零转码损耗、**真正 24fps**、素材体积 6.7 MB/角色（比转帧小 4 倍）。
**代价**：改动面大（约 8 个文件 + 6 个测试文件），且 `<video>` 的 `playbackRate` 做 tok/s 映射
在低速率下会有音画/帧同步问题；命中区域需重新测量。**风险与工作量明显高于 A。**

---

### 方案 C：只做"配色素材替换"（最小改动）

保持 sprite2d + 现有 5 套调色板，只把鲸鱼娘的 5 套 palette 换成 AI 姐妹们手工挑的 5 张定妆图。

**优点**：改动最小、体积可控。
**代价**：**不满足你的要求**（"按厂商匹配后替换为默认""分了不同模型的形象"），只是换皮肤。
**仅在你决定"先要回滚成本最低的一版"时选它。**

---

### 方案 D：A + 上游状态钩子一起补（推荐升级版 = **A + §2.3 的 1/2/3/4/5/9**）

在 A 之上补 6 个状态钩子：
1. `approval/asked` → 新相位 `approval`（等待你批准），不与 `waiting` 混用。
2. `todo/write` → `taskHint` 字段，气泡第二行显示当前 `in_progress` 待办。
3. goal 续跑轮：`user/message.source.kind==='goal'` + `update_goal{action}` → 收尾轮才 `done`。
4. `working → result` 5 s 抖动压制（新增 `work-flip-gate.ts`）。
5. 终态气泡独占 10 s，不被后续事件抢占。
9. 外部控制 API：`/api/pet/menu/item`、`/anim`、`/broadcast`、`/position` → 支持上游那 5 个"破壁互动"。

**代价**：在 A 之上 +约 4 个新模块 + `state.ts` 相位扩展（会影响 `blink-frequency` 等按帧索引的表，需回归）。

---

## 5. 推荐落地路径（分阶段，每阶段可独立验收）

| 阶段 | 内容 | 产出 | 验收 |
| --- | --- | --- | --- |
| **P0**（本次） | 侦查报告 + 映射表 | 本文件 | 你确认方案 |
| **P1** | 转帧管线 `scripts/import-ai-sisters.py` + 1 个角色（`gemini`）走通 | `assets/ai-sisters/gemini/`（17 轨 / 43 帧 / 7.6 MB） | `pnpm build` + 设置页能选中并播放 |
| **P2** | 全 16 角色转帧 + 命中多边形 + `pet.json` | `assets/ai-sisters/*`（122 MB） | registry 全量加载零 warning |
| **P3** | 每会话形象分发（§4 A2）+ 默认切到 Gemini酱 | `account-sisters.ts`、`service.ts`、`PetGroupEntry`、`pet-main.js` | 3 个会话分别跑 GPT/Claude/Gemini → 三只不同形象 |
| **P4** | tok/s 全轨映射开关 + 气泡状态钩子（§2.3 的 1/2/3/4/5） | `state.ts` 相位扩展、`work-flip-gate.ts` | 单元测试 + 桌面实测 |
| **P5** | （可选）外部控制 API + 破壁互动菜单 | `/menu/item` 等 4 条路由 | 上游 `sisters-director.mjs` 可直接连 |

P1 的逐文件改动清单（精确到行）已单独落盘：[`docs/ai-sisters-p1-plan.md`](ai-sisters-p1-plan.md)。

### 5.1 模型 → 形象映射表（草案，已落盘 `docs/ai-sisters-roster.json`）

| 模型族 | 角色 id | 名字 | 兜底色 |
| --- | --- | --- | --- |
| gemini / google / vertex | `gemini` | Gemini酱 | ds |
| gpt / openai / codex / o1,o3,o4 | `chatgpt` | GPT龙娘 | gpt |
| claude / anthropic（默认） | `claude` | Claude酱 | claude |
| claude-opus / opus | `claude-opus` | Opus大小姐 | claude |
| claude-haiku / haiku | `claude-fish` | 克劳德鱼 | claude |
| kimi / moonshot | `kimi` | Kimi酱 | kimi |
| glm / zhipu / z.ai | `glm` | GLM酱 | glm |
| qwen / tongyi / dashscope | `qwen` | 千问酱 | +275° |
| qwq / qvq | `qwq` | QwQ酱 | +275° |
| grok / xai | `grok` | Grok酱 | +320° |
| doubao / seed / volcengine | `doubao` | 豆包酱 | +12° |
| yuanbao / hunyuan | `yuanbao` | 元宝酱 | +42° |
| minimax / hailuo | `minimax` | 海螺酱 | +335° |
| ernie / wenxin / baidu | `ernie` | 文心酱 | +190° |
| nvidia / nemotron | `nvidia` | CUDA娘 | +100° |
| copilot / github | `copilot` | Copilot酱 | +210° |
| deepseek / ds（当前默认） | **保留鲸鱼娘** | 鲸鱼娘 | ds |

> 注：DeepSeek 本身没有对应姐妹（上游没有 DeepSeek 角色），建议 **DeepSeek 会话继续用鲸鱼娘**
> —— 这恰好满足"鲸鱼娘保留但不再做默认"。

---

## 6. 需要你拍板的 6 个决策点

1. **方案**：A（推荐）/ B（原生 24fps，改引擎）/ C（只换配色）/ D（A + 状态钩子）。
2. **抽帧密度**（决定高 tok/s 下的循环观感，见 §2.2.1）：
   **`every3` / 42 帧 / 122 MB（推荐，174 tok/s 下 0.70 s 循环）** /
   `every2` / 62 帧 / 182 MB（1.03 s 循环，更像跑步但文件更大，idle 需裁 1 帧）/
   `every4` / 31 帧 / 122 MB（0.52 s 循环，偏急促）。
3. **帧率护栏**：要不要在 P4 加 `animationRunFpsCeiling`（默认 60，防超刷新率白解码）
   与 `animationRunFpsFloor`（默认 8，防低 tok/s 夹到 1 FPS 像卡死）？
4. **角色范围**：全 16 位 / 只做 6 个主流（gemini·chatgpt·claude·kimi·glm·qwen，约 46 MB）。
5. **DeepSeek 会话用什么**：继续鲸鱼娘（推荐）/ 也指定一位姐妹。
6. **状态钩子要不要一起做**（§2.3 的 1/2/3/4/5/9），还是先只做形象替换。

---

## 7. 风险与回滚

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| 帧数 64 上限 | manifest 被拒，形象不出现 | every3/43 帧方案已实测 0 超标（every2 仅 idle 65 帧，裁 1 帧即合规） |
| 命中多边形缺失 | 点不到 / 误点 | P2 内生成，缺失时退回整矩形（现有兜底） |
| 体积膨胀 | 安装包 +122 MB | 仅打包选中的角色；`files` 白名单按需列 |
| 每会话形象改造影响多宠布局 | 大小/避让错乱 | `petRenderSize` 增加按 `petId` 分支；保留旧路径 |
| 相位扩展破坏按帧索引表 | 眨眼表越界 | `createBlinkFilter` 已按 `columns` 分支，新增相位不会传入 |
| 许可 | 必须署名 | MIT 保留 `linyucion` 与 `PC2005-cloud`，写进 `THIRD_PARTY_NOTICES.md` |

**回滚**：所有改动集中在新增 `assets/ai-sisters/`、新增 3 个源文件、以及 `defaults.ts` 一行；
`whale-girl-refined` 全程不动，删掉新增目录 + 还原 `DEFAULT_PET_ID` 即完全回退。

---

## 8. 本次侦查的执行记录（可复核）

- `https://github.com/linyucion/dsh-pet-ai-sisters` → HTTP 200（README 全文抓取）
- GitHub API tree（448 项）/ blobless clone（代理 `127.0.0.1:7897`）→ 素材清单与体积
- `ffprobe`：`vp9 / 640×360 / 24fps / alpha_mode=1`
- `ffmpeg -c:v libvpx-vp9` 抽帧 → 129 帧 RGBA，白/深底合成无白边
- 全 17 段 × 5 组参数真实编码 → `%TEMP%\encode-report.json`
- `PC2005-cloud/dsh-pet` 完整克隆（149 MB）→ `work-status.ts` / `bubble-slots.ts` / `notify-events.ts` 对照
- `@deepseek-ai/dsh-session/lib/types/known-event-types.js` → DSH 62 个会话事件全表

**未做**：任何素材替换、任何现有形象/默认值改动、任何 `pet.json` 修改。
