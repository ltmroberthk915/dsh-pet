# 蓝毛大肥鱼 → DeepSeek 家族形象

> 结论：原版蓝毛大肥鱼已完成 frames2d 移植并实装（**1.6.1**），运行时共 **20 个形象**。

## 1. 为什么是它

上游 AI 姐妹包**只有 16 位厂商，没有 DeepSeek**——三路核实：

| 核实方式 | 结果 |
| --- | --- |
| 本地已下载素材（4 个 pack 解包） | 16 个 `-animation` 目录 |
| 上游 config 清单 | 16 个 `-config.json` |
| GitHub API 实时读 `pet/` 目录 | 16 个，`has deepseek? false` |

而本仓库 `modelPalette()` 早就把 `deepseek` 映射到 `ds` 配色：

```ts
// src/session-colors.ts:15
if (/deepseek|(^|[\s/_-])ds([\s/_-]|$)/.test(name)) return 'ds'
```

也就是说 **DeepSeek 是唯一有专属配色、却没有专属形象的主力厂商**。原版大肥鱼正好补这个位——而且它不是"凑数"：上游姐妹包的 README 自己写着「**1:1 对齐大肥鱼基线**」（`foot_y = 330`、`size 462`），**大肥鱼就是姐妹们的对齐基准**。

## 2. 规格同源（实测，非推断）

| 项 | 蓝毛大肥鱼（PC2005-cloud/dsh-pet） | AI 姐妹 |
| --- | --- | --- |
| 分辨率 | 640×360 | 640×360 |
| 帧率 | 24 fps | 24 fps |
| 编码 | VP9 / yuva420p（带 alpha） | 同 |
| **身体高度** | **267 px** | **267 px** |
| **脚底基线** | **y = 330** | **y = 330** |
| 单段帧数 | **241**（`工作状态-垂头叹气冒汗` 为 118） | 120 |
| 源量 | 115 段 / 55.5 MB | 272 段 / 119.6 MB |

身体高度与基线**逐像素一致**，这就是"同规格"的硬证据。

## 3. 移植参数

因为身体尺寸一致，裁剪窗口可以直接复用姐妹的推导：

- **横向**：`≥5% 帧包络` = `x[180,446]` → 加 6px pad → 夹到 320px → **`x=154, w=320`**
- **纵向**：与姐妹相同 `y=16..359`
- **输出**：`h=200` → **cell = 186×200**（与 13 位姐妹完全相同，桌面窗口footprint 一致）
- **抽帧**：241 帧用 every3 会留 81 帧 > 64 上限，所以用 **every4**（61 帧 / 167 ms）

结果：**18 轨 / 1,096 帧 / 9.1 MB**。

## 4. 许可

`MIT License, Copyright (c) 2026 PC2005-cloud`，可合规移植。manifest 里保留 `homepage` 指向上游仓库，署名随包流通。

## 5. 动作映射（与姐妹同一词表）

| 上游动作 | 轨道 |
| --- | --- |
| 待机呼吸休闲 | `idle` |
| 东张西望 | `waiting` |
| 写代码 | `running` |
| 开心小跑 | `running-right` + `running-left`（镜像） |
| 点击回应-元气挥手 / 开心跃动 | `waving` / `jumping` |
| 工作状态-垂头叹气冒汗 | `failed` |
| 被鼠标拖拽悬空反馈 | `drag` |
| 睡觉-开始 / 循环 / 起来 | `sleep-intro` / `sleep` / `standup` |
| 鲸鱼吐泡泡特效 | `perk` |
| 原地敲击桌面互动 | `knock` |
| 照镜子 | `peek` |
| 荡秋千 | `swing` |
| 原地小憩沉眠 | `lounge` |
| 打瞌睡被惊醒 | `doze` |

> 上游 115 段里只取了 17 段映射到现有词表。其余（`吃大闸蟹`、`舞狮头`、`堆雪人`、`五子棋`、`余额-钱袋满溢` 等）本仓库没有对应轨道，暂未引入。

## 6. 实装

`scripts/install-pet.ps1 -Version 1.6.1`（已参数化，不再写死版本号）。

```
- dsh-pets-multiworkers 1.6.0
+ dsh-pets-multiworkers 1.6.1
Done in 20s
```

回读校验 9/9 通过；运行时实测：

```
GET /api/pet/pets                        -> 20 个形象
GET /pet/whale-fish/frames/idle/f000_167.webp          -> 200 image/webp 8.4 KB
GET /pet/whale-fish/frames/running-right/f000_167.webp -> 200 image/webp 8.5 KB
GET /pet/whale-fish/frames/perk/f000_167.webp          -> 200 image/webp 8.5 KB
GET /pet/whale-fish/pet.json             -> 18 tracks, license=MIT
```

## 7. 验证

```
tsc -b                              exit 0
tsc -p tsconfig.test.json           exit 0
vitest                              54 文件 / 617 通过 / 1 跳过
```

新增 4 个测试（`src/ai-sisters.test.ts`），其中一条**专门防尺度漂移**：
断言大肥鱼的帧与 Gemini 的帧高度相同、宽度差 ≤4px。因为桌面窗口宽度 =
`size × cell.width / cell.height`，一旦裁剪窗口变化，这只角色会在同一窗口里
明显比旁边的大——这种问题在静态截图里很难发现。

## 8. 还没做的

- **S2**：`DEFAULT_PET_ID` 仍是悬空的 `'whale-girl'`（包里没有这个 id），实际回落到精致版
- **S3**：按会话模型自动分发给对应形象（现在 20 位都只能手动选）
- **S4**：帧率护栏（上限 60 / 下限 8）

所以大肥鱼现在**可选、能跑**，但还没有"DeepSeek 会话自动用大肥鱼"的行为。
