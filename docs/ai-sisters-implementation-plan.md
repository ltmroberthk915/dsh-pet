# AI 姐妹形象替换 · 清晰修改规划

> 前置阅读：[侦查报告](ai-sisters-recon.md)（实测数据与方案对比）· [P1 逐文件清单](ai-sisters-p1-plan.md)
> 本文是**可执行的修改规划**：分几步、每步改什么、怎么验收、怎么退回。
> 状态：仍未改动任何源码与素材，等你确认后开工。

---

## 0. 总目标（一句话）

把「一个鲸鱼娘 + 5 套配色」换成「**按模型厂商自动匹配 16 位 AI 姐妹形象**」，
鲸鱼娘**保留可选**但不再做默认，且**保住 tok/s 帧率公式的全部能力**。

---

## 1. 五个阶段总览

| 阶段 | 目标 | 产出 | 预估 | 可独立回滚 |
| --- | --- | --- | --- | --- |
| **S0** | 素材管线 | 转帧脚本 + 16 角色帧序列（平铺 `assets/<id>/`）+ 命中多边形 | 中等 | ✅ 纯新增目录 |
| **S1** | 让形象能被选中 | registry 收录 + 设置页列出 | 小 | ✅ |
| **S2** | 默认形象切换 | 默认 = Gemini酱，鲸鱼娘降为可选 | 极小 | ✅ 一行 |
| **S3** | 每会话按模型分发 | `sessionPets` + 三端按会话取形象 | 中 | ✅ 开关可关 |
| **S4** | 帧率护栏（可选） | `ceiling` / `floor` 两个参数 | 小 | ✅ 默认不改变行为 |

**关键顺序原则**：S0→S1→S2 每一步都能单独验收；
**S3 才是真正的功能升级**，但它依赖 S1（要多形象才能分发）；
S4 与形象无关，随时可插。

---

## 2. S0 · 素材管线（纯新增，零风险）

### 2.1 做什么

新增 `scripts/import-ai-sisters.py`（**用 Python** —— 项目现有 12 个 `.py` 脚本，
`build-companion-assets.py` / `build-dense-animation.py` / `build-hit-envelopes.py`
都是 Python + Pillow/numpy，这里必须跟同一套约定，且后续要用 Pillow 量 alpha 包围盒）。
ffmpeg 作为外部进程调用（与现有脚本一致）。

### 2.2 参数（已实测确定）

| 项 | 值 | 依据 |
| --- | --- | --- |
| 解码器 | `ffmpeg -c:v libvpx-vp9` | 必须显式指定，否则 alpha 丢失（实测警告） |
| 裁切 | `crop=216:296:212:40` | alpha 包围盒 x221–417 / y62–330，留边 |
| 缩放宽 | 144 px | 体积与清晰度平衡 |
| 抽帧 | `select='not(mod(n,3))'` = every3 | 42 帧 → 174 tok/s 下 0.70 s 循环，64 上限 0 超标 |
| 编码 | `libwebp -quality 80 -compression_level 4` | 7.6 MB/角色 |
| 命名 | `<动作>_<序号>_<ms>.webp` | 走 `registry.ts:730` 的 `_<ms>` 时长后缀，免写 `frameMs` |

### 2.3 产出结构

**两条硬约束（都会直接导致 manifest 被拒）：**

1. **轨道名必须是小写 kebab**：`FRAMES2D_TRACK_NAME = /^[a-z0-9][a-z0-9-]*$/`（`manifest-v2.ts:399`）。
   上游那 17 个中文动作名**不能当轨道名/目录名**，必须映射成英文 id。
2. **目录约定**：`<pet.json 所在目录>/<frames2d.dir>/<轨道名>/<帧文件名>`。
   参照 `assets/miku`：`dir = "thumb"` → `thumb/idle/miku-pet-stop1.webp`。

**动作名 → 轨道名映射（17 条，已定）：**

| 上游动作 | 轨道名 |
| --- | --- |
| 待机呼吸休闲 | `idle` |
| 东张西望 | `waiting` |
| 认真写代码 | `running` |
| 轻快小跑 | `running-right` / `running-left` |
| 点击回应-开心跃动 | `jumping` |
| 委屈叹气冒汗 | `failed` |
| 点击回应-元气挥手 | `waving` |
| 被鼠标拖拽悬空反馈 | `drag` |
| 睡觉-开始 | `sleep-intro` |
| 睡觉-循环 | `sleep` |
| 睡觉-起来 | `standup` |
| 招牌特技-个人秀 | `perk` |
| 敲敲玻璃求关注 | `knock` |
| 钻文件夹探头 | `peek` |
| 坐姿悠闲晃脚 | `swing` |
| 悠闲小憩摸鱼 | `lounge` |
| 抱云朵小憩 | `doze` |

产出结构（**平铺一级，不嵌套** —— 见下方原因）：

```
assets/
  whale-refined/        ← 现有，保留
  miku/                 ← 现有，保留
  blue-whale-business/  ← 现有，保留
  gemini/               ← 新增：一级目录，scanPetDir 才能扫到
    pet.json
    voice.json
    avatar.webp
    frames/
      idle/      1_125.webp 2_125.webp ...
      waiting/   1_125.webp ...
      running/   1_125.webp ...
      ...
  chatgpt/  claude/  kimi/  glm/  qwen/  qwq/  grok/  doubao/
  yuanbao/  nvidia/  copilot/  minimax/  ernie/  claude-fish/  claude-opus/
```

> **为什么不能放 `assets/ai-sisters/gemini/`**：`scanPetDir` 是**单层**遍历——
> `manifestFile = join(dir, name, 'pet.json')`、`entryDir = join(dir, name)`（`registry.ts:873/877`）。
> 它只认 `assets/<name>/pet.json`。放两级目录需要改 `scanPetDir` 递归，那会波及
> 用户自定义目录扫描（`petsDir` / `dshPetsDir`），风险不划算。
> **采用平铺**：16 个目录直接放 `assets/` 下，与现有 3 个同级，`singlePet` 的 `names`
> 数组把 16 个 id 加进去即可，**零代码结构改动**。

**帧文件名用纯序号**：`<n>_<ms>.webp`（如 `12_125.webp`）。
已实测两个正则都能正确解析：`FRAMES2D_FILENAME_MS = /_(\d+)\.[^.]+$/` 取到 `125`，
`FRAMES2D_FRAME_INDEX = /(\d+)(?:_\d+)?\.[^.]+$/` 取到 `12`；
且 `registry.ts:716` 的自然排序把 `2` 排在 `10` 之前（实测 PASS）。
**不要**在文件名里塞中文动作名——那是目录/映射表的事，塞进去只会增加歧义。

### 2.4 `gameplay` 块能引用哪些轨道（已核实全部限制）

`gameplay.ts` 的 `parseStateRef` 要求引用名**必须已声明为 frames2d 轨道**，
否则报 `must name a declared frames2d track` 并丢弃该条。逐项限制：

| 位置 | 限制 | 我们的值 |
| --- | --- | --- |
| `idleDirector.acts[].track` | 必须是已声明轨道；`acts` 最多 **16** 条 | 5 条（perk/knock/peek/swing/lounge）✅ |
| `idleDirector.acts[].phrases` | 最多 **64** 行，每行 ≤ **120** 字符 | 由上游台词包映射 |
| `idleDirector.intervalMs` | 整数 1000–60000 | 5000 |
| `idleDirector.maxMiss` | 整数 0–10 | 2 |
| `idleDirector.idleWeight` | 整数 0–10000 | 40 |
| `sleep.state` / `sleep.wakeState` | 必须是已声明轨道 | `sleep-intro` / `standup` |
| `sleep.restore` | 必须存在 | energy +4 / 30s |
| `dragState` / `dragEndState` | 必须是已声明轨道 | `drag` / `standup` |
| `work.state/successState/failState` | 都必须是已声明轨道 | 本方案**不启用** work（上游无对应动作） |

> 结论：18 条轨道（含 `running-right`/`running-left` 两条）足够覆盖上述全部引用，
> 且 `acts` 只用了 5/16、phrases 远低于 64 行上限——**没有触顶风险**。

### 2.5 验收

- [ ] 每个角色 **18 条轨道**（17 个动作，跑动拆左右），**每轨 ≤ 64 帧**（脚本内置断言，超了就报错退出）
- [ ] 每角色体积 ≤ 9 MB
- [ ] 抽一帧 `f010.png` 合成白/深底，**无白边黑边**（人工看图）
- [ ] 跑 `python scripts/build-hit-envelopes.py` 生成命中多边形。
      该脚本**已支持 frames2d**（读 `manifest.frames2d`、按 `ImageOps.contain` 复刻
      `Frames2dVisualMount` 的布局），只需把 `__main__` 里的角色目录列表
      `['whale-refined','miku','blue-whale-business']` 加上 16 个新角色。
      脚本内置 `assert not np.any(union & ~covered)` —— 多边形漏帧会直接报错。

### 2.6 回滚

删除新增的 16 个 `assets/<id>/` 目录 + 还原 `pet-hit-envelopes.generated.ts`。**源码零改动。**

---

## 3. S1 · 让形象能被选中

### 3.1 改哪里（共 2 处必改 + 1 处可选）

| 文件:行 | 现状 | 改成 |
| --- | --- | --- |
| `src/registry.ts:1122` | `names: ['whale-refined','miku','blue-whale-business']` | 追加 16 个新 id，共 19 个 |
| `package.json:47-50` | `files` 只打包 3 个 assets 目录 | 追加 `"assets/gemini"` 等 16 行（或按需只加选的） |
| `src/registry.ts:526` | `servable` 只对 whale/business 加 palette 兄弟图 | 无需改（新角色不吃 palette） |

**`names` 只是过滤数组**（`scanPetDir:866` 的 `options.names ?? readdirSync(dir)`），
不限制长度、不需要改函数签名、不影响用户自定义目录扫描。所以直接列 19 个即可：

```ts
names: [
  'whale-refined', 'miku', 'blue-whale-business',      // 现有 3 个，一律保留
  'gemini', 'chatgpt', 'claude', 'kimi', 'glm', 'qwen', 'qwq', 'grok',
  'doubao', 'yuanbao', 'nvidia', 'copilot', 'minimax', 'ernie',
  'claude-fish', 'claude-opus',
]
```

> 注意：`names` 里的字符串是**目录名**，而 `entry.id` 来自 `pet.json` 的 `id` 字段。
> 本方案让两者一致（目录 `gemini` ↔ `id: "gemini"`），避免排查困难。

### 3.2 会自动生效的部分（不用改）

- **设置页形象选择器**：`PetSettingsCard` 从 `/api/pet/pets` 拉列表（`PetSettingsCard.tsx:86`），
  registry 一多就自动出现，**零代码改动**。
- **命中区域**：`pet-hit-envelope.ts` 按 `petId + ':' + track` 查表，S0 生成后自动可用。
- **桌面窗口尺寸**：`pet-main.js:141` 用 `cell.width/cell.height` 比例，frames2d 的 cell 来自首帧
  （`registry.ts:830`），自动正确。

### 3.3 会失败的测试（必须一起改）

| 测试 | 断言 | 改法 |
| --- | --- | --- |
| `companion-assets.test.ts:12` | `toEqual(['blue-whale-business','miku','whale-girl-refined'])` | 改成 `arrayContaining` + 数量断言 |
| `companion-assets.test.ts:13` | `defaultEntry().id === 'whale-girl-refined'` | → `'gemini'`（S2 后） |
| `local-upgrade.integration.test.ts:33` | 同上 `toEqual([...])` | 同上 |
| `local-upgrade.integration.test.ts:34` | `defaultEntry()` | → `'gemini'` |

### 3.4 验收

- [ ] `pnpm typecheck` + `pnpm test` 全绿
- [ ] registry 加载 16 个新角色**零 warning**
- [ ] 设置页下拉能列出全部 19 个形象（16 + 鲸鱼娘 + MIKU + 商务鲸）
- [ ] 逐个选中，idle 能播、点击有反应

### 3.5 回滚

还原 `registry.ts:1122` 与 `package.json` 一行。

---

## 4. S2 · 默认形象切换（鲸鱼娘降级）

### 4.1 改动（1 个文件 1 行 + 1 处兜底）

```ts
// src/defaults.ts:4
- export const DEFAULT_PET_ID = 'whale-girl'
+ export const DEFAULT_PET_ID = 'gemini'
```

```ts
// src/registry.ts:1191  singlePet 兜底
- defaultEntry: () => (options.singlePet ? entries.find(e => e.id === 'whale-girl-refined') : undefined) ?? ...
+ defaultEntry: () => (options.singlePet ? entries.find(e => e.id === DEFAULT_PET_ID) : undefined)
+   ?? entries.find(e => e.id === 'whale-girl-refined') ?? ...   // 老用户兜底不变
```

**关键**：`whale-girl-refined` **不删除、不修改**，只是不再是默认。
已有安装的 `pet.json` 里 `petId` 是显式持久化的（`persist.ts:118`），
**老用户升级后看到的还是原来的鲸鱼娘**，不会被强制换掉——这是安全的。

### 4.2 验收

- [ ] 全新安装（空 `pet.json`）→ 默认显示 Gemini酱
- [ ] 老安装（`petId: 'whale-girl'`）→ 升级后**仍是鲸鱼娘**
- [ ] 设置页能切回鲸鱼娘

### 4.3 回滚

改回 `'whale-girl'` 一行。

---

## 5. S3 · 每会话按模型分发形象（核心功能）

这是你说的"按照不同模型厂商匹配后替换为默认"的真正实现。

### 5.1 机制设计

**现状**：`service.ts:1175` 只有全局一个 `pet`，`companions[]` 共用同一个 `entry`，
只有 `color` 是 per-session 的（`session-colors.ts`）。

**目标**：新增与 `sessionColors` **完全同构**的 `sessionPets`。

```ts
// 新增 src/account-sisters.ts —— 与 session-colors.ts:modelPalette 同构
export function modelPetId(model: unknown, provider?: unknown): string | undefined
// 映射表见 docs/ai-sisters-roster.json（16 条规则，按具体度排序）
```

### 5.2 逐处改动

| # | 文件:行 | 现状 | 改成 |
| --- | --- | --- | --- |
| 1 | 新增 `src/account-sisters.ts` | — | `modelPetId()` 纯函数 + 单测 |
| 2 | `src/persist.ts:114` 附近 | 只有 `sessionColors` | 新增 `sessionPets?: Record<string,string>` + `loadSessionPets()` |
| 3 | `src/ledger.ts:106` | `setSessionColor()` | 新增同构 `setSessionPet()` |
| 4 | `src/service.ts:1208` | `assignSessionColor()` | 同处追加 `assignSessionPet()`，复用同一 `request/context` 时点 |
| 5 | `src/service.ts:170` | `PetCompanionView` 无形象字段 | 新增 `petId?: string` |
| 6 | `src/service.ts:1043` | `const entry = this.activeEntry()` | `const entry = this.entryFor(companionSessionId)` |
| 7 | `src/service.ts:1175` | 全局 `pet` 不变 | **保持不变**（主形象语义不变） |
| 8 | `src/client/PetGroupEntry.tsx:29` | `setSnapshot({...snapshot, ...c})` | 同时把 `pet` 替换成该会话的 registry 项 |
| 9 | `desktop/pet-main.js:140` | `petDefinitions.find(p => p.id === view.pet?.id)` | 已有逻辑，**无需改**（只要 view.pet 正确） |

### 5.3 兜底与开关

- **未知模型** → 回落到用户选的全局形象（`petId`），再回落 `DEFAULT_PET_ID`。
- **新增设置开关** `perSessionModels: boolean`（默认 `false`）。
  **默认关闭**意味着 S3 上线后行为不变，用户主动打开才启用——
  这是最重要的安全阀，避免"升级后形象全变"的惊吓。
- 老用户 `sessionPets` 为空 → 行为与今天完全一致。

### 5.4 验收（这是最需要真机验证的一步）

- [ ] 开 3 个会话，分别用 DeepSeek / GPT / Claude 模型
- [ ] 打开 `perSessionModels` 后 → 三只不同形象（鲸鱼娘 / GPT龙娘 / Claude酱）
- [ ] 关闭开关 → 三只全部回到全局形象
- [ ] 多宠同屏布局不乱（`findOpenPosition` 用各自 cell 比例，需实机看）
- [ ] 桌面端 + 浏览器端一致
- [ ] 会话删除后 `sessionPets` 一起清理（对齐 `forgetSession` 现有逻辑）

### 5.5 回滚

开关默认关闭 = 零影响；删 `account-sisters.ts` 即回到今天的行为。

---

## 6. S4 · 帧率护栏（可选，与形象无关）

### 6.1 为什么需要（用你的参数 k=1、b=-60 实测）

| 问题 | 实测 | 后果 |
| --- | --- | --- |
| **无上限** | `tickFps(174,1,-60)=114`，屏幕只有 60Hz | 白解码 + 锯齿，54 帧看不见 |
| **低端夹死** | `tickFps(60,1,-60)=1`，1 FPS | 42 帧要 42 秒循环，看着像卡死 |

### 6.2 两个新参数（默认不改变现有行为）

```ts
// src/animation.ts
animationRunFpsCeiling   // 新增，默认 0 = 不封顶（保持现有行为）
animationRunFpsFloor     // 新增，默认 0 = 不托底（保持现有行为）
```

用户想要"别超过屏幕刷新"就填 60，想要"低 tok/s 也别太慢"就填 8。
**默认 0 意味着不改任何现有用户的观感**——这符合"不破坏"原则。

### 6.3 改哪里

| 文件:行 | 改动 |
| --- | --- |
| `src/animation.ts:51` `effectiveFps()` | 加 ceiling clamp（上限）与 floor clamp（下限） |
| `src/persist.ts` `PetDisplayConfig` | 加两个可选数值字段 + 校验区间 |
| `src/service.ts:926` setConfig 白名单 | 加两个字段 |
| `src/client/PlaybackSettings.tsx` | 加两个输入框 |
| `src/animation.test.ts` | 新增边界测试 |

### 6.4 验收

- [ ] 两个参数都设 0 → 现有所有测试与观感不变
- [ ] ceiling=60 → 174 tok/s 时不再请求 114 FPS
- [ ] floor=8 → 60 tok/s 时不再是 1 FPS

---

## 7. 依赖与顺序

```
S0 转帧 ──► S1 registry 收录 ──► S2 默认切换
                                    │
                                    ▼
                              S3 每会话分发（需 S1 完成）
                                    │
S4 帧率护栏 ──── 与上面全无依赖，随时可做 ────┘
```

**建议节奏**：S0+S1 一起做（做完就能手动选 16 个形象，已经是个可交付版本），
先给你看效果；确认后再做 S2、S3。S4 单独一轮。

---

## 8. 每阶段结束的固定检查

```powershell
pnpm typecheck          # 类型
pnpm test               # 全量测试（含 40+ 文件）
pnpm build              # 构建，检查 client.js 无 node: 泄漏
```

外加：
- registry `warnings` 必须为空数组
- `THIRD_PARTY_NOTICES.md` 补 `linyucion`（MIT）+ `PC2005-cloud/dsh-pet` 署名

---

## 9. 风险清单（按严重度）

| 风险 | 严重度 | 缓解 |
| --- | --- | --- |
| 每会话形象导致多宠布局错乱 | 高 | 开关默认关闭；S3 单独一轮；实机验收 |
| 16 角色全量打包 +122 MB | 中 | 可只打包 6 个主流（46 MB）；`files` 白名单按需 |
| 命中多边形未生成导致点不到 | 中 | S0 内置断言；缺失时现有代码退回整矩形 |
| 老用户升级后形象被换掉 | 中 | `petId` 已持久化，S2 只影响全新安装 |
| 帧数超 64 导致 manifest 被拒 | 低 | S0 脚本内置断言，every3 实测 0 超标 |
| 相位扩展破坏眨眼表 | 低 | 本次不改 `ActivityPhase`，无影响 |

---

## 10. 需要你确认的 4 件事

1. **角色范围**：全 16 位（122 MB）/ 只做 6 个主流（46 MB，gemini·chatgpt·claude·kimi·glm·qwen）。
2. **节奏**：先做 S0+S1 给你看效果，还是 S0→S3 一次做完。
3. **S3 开关默认值**：`perSessionModels` 默认 `false`（推荐，安全）/ `true`（一升级就生效）。
4. **S4 帧率护栏**：这轮做 / 下一轮 / 不做。
