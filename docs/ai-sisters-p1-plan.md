# 第二阶段（P1）实施清单 · AI 姐妹形象移植

> 前置：`docs/ai-sisters-recon.md`（方案 A 已确认后使用本清单）。
> 本文件只是**待批准的执行计划**，尚未改动任何素材。

---

## 1. 需要新增/修改的文件（精确到行）

### 1.1 新增

| 文件 | 作用 | 关键点 |
| --- | --- | --- |
| `scripts/import-ai-sisters.py` | webm → frames2d 帧序列 | `libvpx-vp9` 解 alpha、`crop=216:296:212:40`、`select='not(mod(n,3))'`（每 3 帧取 1）、`scale=144`、`libwebp -q 80` |
| `assets/ai-sisters/<id>/pet.json` | 每个姐妹的清单 | `renderer: "frames2d"`、17 轨、`phases` 7 相位、`gameplay` 块 |
| `assets/ai-sisters/<id>/voice.json` | 气泡文案包 | 由上游 `*-config.json` 的 `workStatusTexts`/`sleep*Texts` 映射到本仓库 `STATUS_SCENES` |
| `assets/ai-sisters/<id>/avatar.webp` | 设置页头像 | 上游 `*-avatar.png`（124 KB → webp 约 30 KB） |
| `src/account-sisters.ts` | `modelPetId(model, provider)` | 与 `session-colors.ts:modelPalette` 同构；表见 `docs/ai-sisters-roster.json` |
| `src/client/session-pet.ts` | 客户端按会话取定义 | `definitionForCompanion(pets, companion)` |
| `scripts/build-sister-hit-envelopes.py` | 命中多边形生成 | 复用 `scripts/build-hit-envelopes.py` 的采样逻辑，输出到 `pet-hit-envelopes.generated.ts` |

### 1.2 修改（逐处）

| 文件:行 | 现状 | 改动 |
| --- | --- | --- |
| `src/defaults.ts:4` | `DEFAULT_PET_ID = 'whale-girl'` | → `'gemini'` |
| `src/registry.ts:1122` | `names: ['whale-refined','miku','blue-whale-business']` | 追加 `'ai-sisters'` 目录（或改为读 `assets/ai-sisters/*`） |
| `src/registry.ts:1191` | `singlePet` 兜底找 `whale-girl-refined` | → 找 `gemini`，找不到再退回 `whale-girl-refined` |
| `src/service.ts:1043` | `const entry = this.activeEntry()` | → `const entry = this.entryFor(currentSessionId)`（按会话解析） |
| `src/service.ts:1175` | `pet: { id: entry.id, ... }` | 保持不变（主形象），但 `companions[]` 各自带 `petId` |
| `src/service.ts:170` | `PetCompanionView` | 增加 `petId?: string` |
| `src/service.ts:1208` | `assignSessionColor()` | 同处一起 `assignSessionPet()`，写 `ledger.setSessionPet` |
| `src/ledger.ts:106` | `setSessionColor` | 新增同构 `setSessionPet`（`sessionPets: Record<string,string>`） |
| `src/ledger.ts:124` | `setPetId` | 不改（仍支持手动单选） |
| `src/client/PetGroupEntry.tsx:29` | `setSnapshot({...snapshot, ...c})` | 同时把 `pet` 换成该会话的定义 |
| `desktop/pet-main.js:139` | `petRenderSize(view.pet?.id, ...)` | 用 `view.pet.id`（已有）+ 新增 per-window 定义查找 `petDefinitions.find(p => p.id === view.pet?.id)` |
| `package.json:47-50` | `files` 白名单 | 追加 `"assets/ai-sisters"` |

### 1.3 不需要改（重要）

- `src/manifest-v2.ts` 的校验常量（64 帧上限、扩展名）——every3 方案实测 0 超标，**不动校验器**。
- `src/routes.ts` 的 MIME 表——仍是 webp，**不加 webm**（方案 A 不播视频）。
- `src/animation.ts` 的 tok/s 公式——**不动**，只在 §4 A4 里加开关。

---

## 2. 每个姐妹的 pet.json 骨架

```jsonc
{
  "petManifestVersion": 2,
  "id": "gemini",
  "displayName": "Gemini酱",
  "description": "紫发猫耳偶像少女（社区 AI 拟人二创）",
  "author": "linyucion",
  "license": "MIT",
  "renderer": "frames2d",
  "frames2d": {
    "dir": "frames",
    "defaultFrameMs": 125,
    "tracks": {
      "idle":     { "frames": ["待机呼吸休闲_1_125.webp", "..."], "frameMs": [125, 125], "loop": true },
      "waiting":  { "loop": true,  "frames": ["东张西望_1_125.webp", "..."] },
      "running":  { "loop": true,  "frames": ["认真写代码_1_125.webp", "..."] },
      "running-right": { "loop": true, "frames": ["轻快小跑_1_125.webp", "..."] },
      "running-left":  { "loop": true, "frames": ["轻快小跑_1_125.webp", "..."] },
      "jumping":  { "loop": false, "fallback": "idle", "frames": ["点击回应-开心跃动_1_125.webp", "..."] },
      "failed":   { "loop": false, "fallback": "idle", "frames": ["委屈叹气冒汗_1_125.webp", "..."] },
      "waving":   { "loop": false, "fallback": "idle", "frames": ["点击回应-元气挥手_1_125.webp", "..."] },
      "drag":     { "loop": true,  "frames": ["被鼠标拖拽悬空反馈_1_125.webp", "..."] },
      "sleep-intro": { "loop": false, "fallback": "sleep", "frames": ["睡觉-开始_1_125.webp", "..."] },
      "sleep":    { "loop": true,  "frames": ["睡觉-循环_1_125.webp", "..."] },
      "standup":  { "loop": false, "fallback": "idle", "frames": ["睡觉-起来_1_125.webp", "..."] },
      "perk":     { "loop": false, "fallback": "idle", "frames": ["招牌特技-个人秀_1_125.webp", "..."] },
      "knock":    { "loop": false, "fallback": "idle", "frames": ["敲敲玻璃求关注_1_125.webp", "..."] },
      "peek":     { "loop": false, "fallback": "idle", "frames": ["钻文件夹探头_1_125.webp", "..."] },
      "swing":    { "loop": false, "fallback": "idle", "frames": ["坐姿悠闲晃脚_1_125.webp", "..."] },
      "lounge":   { "loop": false, "fallback": "idle", "frames": ["悠闲小憩摸鱼_1_125.webp", "..."] }
    },
    "phases": {
      "idle": "idle",
      "waiting": "waiting",
      "thinking": "running",
      "tool": "running",
      "review": "running",
      "done": "jumping",
      "failed": "failed"
    }
  },
  "gameplay": {
    "idleDirector": {
      "intervalMs": 5000, "maxMiss": 2, "idleWeight": 40,
      "acts": [
        { "track": "perk",   "weight": 12 },
        { "track": "knock",  "weight": 12 },
        { "track": "peek",   "weight": 12 },
        { "track": "swing",  "weight": 12 },
        { "track": "lounge", "weight": 12 }
      ]
    },
    "sleep": { "state": "sleep-intro", "wakeState": "standup",
               "restore": { "stat": "energy", "amount": 4, "intervalMs": 30000 } },
    "dragState": "drag",
    "dragEndState": "standup"
  }
}
```

> 帧文件名带 `_<ms>` 后缀时，`registry.ts:730` 会优先用它作为时长，无需逐个写 `frameMs`。

### 2.1 帧率公式为什么决定 `frameMs`（必须一起设计）

`tickFps(tok/s) = clamp(1, k × tok/s + b)` 是**播放 FPS**，与实际素材采样率**解耦**；
但 `循环周期 = 帧数 ÷ 播放FPS`，所以**帧数直接决定高 tok/s 下会不会频闪**。

every3 抽帧后每段约 42 帧、素材时长 42×125 ms ≈ 5.3 s。按截图里 k=1、b=-60：

| 场景 | tok/s | 公式 FPS | 42 帧实际循环 | 观感 |
| --- | --- | --- | --- | --- |
| 低位夹死 | ≤60 | 1 | 42 s | 几乎静止（需要 `animationRunFpsFloor`） |
| 中速 | 100 | 40 | 1.05 s | 自然 |
| 常见高速 | 174 | 114（屏幕 60） | **0.70 s** | 正常跑动 ✅ |
| 极高速 | 400 | 340（屏幕 60） | 0.70 s | 与 174 一样（屏幕已封顶） |

→ 所以 `defaultFrameMs` 只影响"原生时长"路径（`fixed` / `native` 模式），
`tick` 模式下由公式接管；**抽帧密度才是真正决定观感的参数**，不能随便选。

---

## 3. 验收清单（每阶段必须全绿）

- [ ] `pnpm typecheck` 通过
- [ ] `pnpm test` 全绿（现有 40+ 测试文件，尤其 `registry.test.ts` / `manifest-v2.test.ts` / `pet-hit-envelope` 相关）
- [ ] `pnpm build` 通过，`lib/client.js` 无 `node:` 泄漏
- [ ] registry 加载新目录 **0 error / 0 warning**
- [ ] 设置页能选中每个姐妹并播放 idle
- [ ] 3 个不同模型会话 → 3 只不同形象（P3）
- [ ] tok/s 变化时跑动轨肉眼可见变速（P4）
- [ ] 在 k=1 / b=-60 下 42 帧循环 ≈ 0.70 s（174 tok/s，屏显封顶 60Hz）
- [ ] `animationRunFpsCeiling=60` / `animationRunFpsFloor=8` 两个护栏生效（P4）
- [ ] 桌面端 + 浏览器端都能显示
- [ ] `THIRD_PARTY_NOTICES.md` 增加 `linyucion`（MIT）与 `PC2005-cloud/dsh-pet` 署名

---

## 4. 回滚点

1. `defaults.ts` 一行（`DEFAULT_PET_ID`）。
2. 删除 `assets/ai-sisters/` 目录。
3. 新增的 `src/account-sisters.ts` / `session-pet.ts` 是**纯新增文件**，删掉即回到 1.5.1 行为。
4. `whale-girl-refined` 全程不修改，永远可作为兜底形象。
