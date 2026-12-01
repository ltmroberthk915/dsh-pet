# AI 姐妹移植 · S0+S1 执行记录

> 上游：`linyucion/dsh-pet-ai-sisters` v4.3.0（MIT, © 2026 linyucion）
> 本轮范围：**S0 素材转换 + S1 注册接入**（S2 默认形象 / S3 每会话分发 / S4 帧率护栏未做）

![16 位姐妹待机原画](sisters-idle-sheet.png)

![16 位姐妹跑动帧](sisters-running-sheet.png)

---

## 1. 成果

| 项 | 数值 |
| --- | --- |
| 角色 | **16 位**，全部接入 |
| 每角色轨道 | **18 条**（7 个活动相位 + 交互 + 玩法词表） |
| 总轨道数 | **288** |
| 总帧数 | **11,697** |
| 总体积 | **111.0 MB** |
| 单角色 | 4.67 MB（doubao）– 8.25 MB（grok） |
| 转换耗时 | 6.5 分钟（16 位，含解码 + 缩放 + 编码） |
| 桌面窗口宽度 @size=160 | **149–192 px**（现有鲸鱼娘 148 px、MIKU 160 px） |
| 角色本体渲染高度 | **148–159 px**（16 位相差 ≤6.9 %） |

对照预算：侦查阶段估 `every3 / w144 / q80` = 122 MB，实际 **111 MB**，落在预算内。

---

## 2. 管线

```powershell
# ① 下载并校验上游素材包（4 个 npm tarball，SHA-512 金标）
$env:HTTPS_PROXY='http://127.0.0.1:7897'; $env:NODE_USE_ENV_PROXY='1'
node scripts/fetch-ai-sisters-packs.mjs
#   -> artwork/ai-sisters-src/pet/<id>-animation/*.webm（272 段）
#   -> artwork/ai-sisters-src/SOURCE.json（含每个包实测 SHA-512）

# ② 建立裁剪表（先跑探针，再生成）
python scripts/probe-ai-sisters-bbox.py       # 每位姐妹的 alpha 包络
python scripts/probe-ai-sisters-crop.py       # p05/p20/p50 持续性跨度
python scripts/build-ai-sisters-crop.py       # -> docs/ai-sisters-crop.json

# ③ 全量转换
python scripts/import-ai-sisters.py --height 200 --quality 80 --vtop 16 --stride 3 --measure
#   -> assets/<id>/pet.json + assets/<id>/frames/<track>/f<nnn>_<ms>.webp

# ④ 校验 + 命中框
node scripts/verify-ai-sisters.mjs
python scripts/build-hit-envelopes.py
```

**`artwork/` 已被 `.gitignore` 忽略**，119 MB 原始素材不进仓库；仓库里只有转换后的 111 MB 成品。

### 2.1 抽帧

`--stride 3`（每 3 帧取 1，素材采样率 8 fps），文件名 `f000_125.webp` 把 125 ms 写进名字，
由 `registry.ts:730` 的 `_<ms>` 后缀读出——**播放速度与上游 24 fps 原始时长一致**，
且每轨 ≤44 帧，符合 `manifest-v2.ts:401` 的 64 帧硬上限。

### 2.2 裁剪（全部实测，非估算）

**纵向：`y=16..359`（344 行），16 位统一。**
不能更紧，原因是用探针逐帧量出来的：

- 跳跃动作顶点到 **y=25**（Gemini「点击回应-开心跃动」），再裁就削头
- 道具到 **y=1**（Minimax「招牌特技」）和 **y=359**（抱云朵/钻文件夹）
- 16 位的身体（≥50 % 帧出现的部分）都在 **y=63..330**，坐姿/呼吸一致

**横向：每位姐妹独立取「≥5 % 帧包络」，夹在 [320, 480]。**

这里踩过一个坑，值得记下来：
第一版按**完整 alpha 包络**裁，结果 qwen 要 622 px、ernie 620 px——因为
千问双扇张开横跨 616 px、文心拖拽特效 599 px。但桌面窗口宽度 =
`size × cell.width / cell.height`（`pet-main.js:140-141`），
于是这几位会被常年关在一个大半透明的 223 px 宽窗里，而身体只占 116 px。
16 位窗口宽度一度差 **1.50 倍**。

改成按**持续性包络**（≥5 % 帧）后：窗口宽度收敛到 **149–192 px（1.29 倍）**，
13 位落在 186×200（149 px），和现有鲸鱼娘 148 px 同档。

收紧后逐帧复核过没切到本体：
- Qwen「认真写代码」敲电脑帧（w=407）、「招牌特技」双扇帧（w=616）——本体与道具都完整，只裁掉框外散落小花
- Grok 敲电脑帧（w=356）、星杖帧（w=303）——同样完整

---

## 3. 动作映射（18 轨）

| 上游动作 | 轨道 | 循环 | fallback |
| --- | --- | --- | --- |
| 待机呼吸休闲 | `idle` | ✅ | — |
| 东张西望 | `waiting` | ✅ | — |
| 认真写代码 | `running` | ✅ | — |
| 轻快小跑 | `running-right` + `running-left` | ✅ | — |
| 点击回应-元气挥手 | `waving` | ❌ | idle |
| 点击回应-开心跃动 | `jumping` | ❌ | idle |
| 委屈叹气冒汗 | `failed` | ❌ | idle |
| 被鼠标拖拽悬空反馈 | `drag` | ✅ | — |
| 睡觉-开始 / 循环 / 起来 | `sleep-intro` / `sleep` / `standup` | ❌ / ✅ / ❌ | sleep / — / idle |
| 招牌特技-个人秀 | `perk` | ❌ | idle |
| 敲敲玻璃求关注 | `knock` | ❌ | idle |
| 钻文件夹探头 | `peek` | ❌ | idle |
| 坐姿悠闲晃脚 | `swing` | ❌ | idle |
| 悠闲小憩摸鱼 | `lounge` | ❌ | idle |
| 抱云朵小憩 | `doze` | ❌ | idle |

**相位映射**（7 个全覆盖，没有相位回落）：

```
idle→idle  waiting→waiting  thinking→running  tool→running-right
review→running  done→jumping  failed→failed
```

`running-left` 是 `running-right` 的水平镜像。渲染器本身不翻转帧
（`frames2d.ts` 只用 `objectFit: contain`，镜像由 `PetSprite.tsx:855` 的
`scaleX(-1)` 在漫游时施加），所以两个方向必须都存在于磁盘上。

---

## 4. 代码改动

| 文件 | 改动 |
| --- | --- |
| `src/registry.ts` | 新增 `SINGLE_PET_IDS`（19 项）+ `PetRegistryOptions.singlePetNames`；替换写死的三名白名单 |
| `package.json` | `files` 增加 16 个 `assets/<id>` |
| `src/client/pet-hit-envelopes.generated.ts` | 重新生成，19 位全有；idle 命中面积缩 55–75 % |
| `src/companion-assets.test.ts` | 断言从「3 个同伴」改为「curated 全集」 |
| `src/local-upgrade.integration.test.ts` | 同上；**新增 HTTP 端到端测试** |
| `src/ai-sisters.test.ts` | **新增**：16 个 manifest 过真实解析器 |

### 新增的 HTTP 端到端测试为什么重要

manifest 通过校验 ≠ 渲染器能画出来。资源路由有 `servable` 白名单，
路径不在名单里就是 404，动画播到一半断掉。所以这个测试对每位姐妹：

1. 走真实 `makePetRoutes` + 真实 Node HTTP 服务器
2. 抓 `manifestUrl`、idle 首帧、idle 末帧，断言 200 + 正确 content-type + 非空字节
3. 断言每条轨的每一帧都在 `servable` 白名单内

---

## 5. 验证

```
tsc -b                          exit 0
tsc -p tsconfig.test.json       exit 0
vitest                          54 文件 / 613 通过 / 1 跳过
node scripts/verify-ai-sisters.mjs   16 位 / 11,697 帧 / 0 缺失 / 0 超 64 / 0 孤儿目录
```

逐位核对（`verify-ai-sisters.mjs` 输出）：

```
ok gemini 18 tracks 712 frames onDisk 712 missing 0
ok kimi   18 tracks 736 frames onDisk 736 missing 0
...（16 位全部 ok）
```

---

## 6. 回滚

```powershell
./scripts/rollback-ai-sisters.ps1              # 只读：看偏离多少
./scripts/rollback-ai-sisters.ps1 -Mode soft   # 保留生成文件，回退源码
./scripts/rollback-ai-sisters.ps1 -Mode hard   # 回起点（要输入 CONFIRM）
```

git 锚点：

```
3d61e8a  fix(assets): size each sister's crop from its body, not its props
de962f0  feat(assets): port the 16 upstream AI sisters as frames2d pets
907d326  docs: record the pixi.js 8.21.0 repair
d9c5cc4  chore: rollback script
65580f0  (tag: baseline-v1.5.1)  ← 起点
```

---

## 7. 尚未做（下一轮）

- **S2**：`DEFAULT_PET_ID` → `gemini`；`whale-girl-refined` 保留但不再默认
- **S3**：`perSessionModels` 默认 `true`、`sessionPets` 持久化、用户可选兜底形象
- **S4**：`animationRunFpsCeiling`（默认 60）/ `animationRunFpsFloor`（默认 8）

现在的状态是「16 位全部可选，但默认仍是鲸鱼娘」——符合先 S0+S1 看效果的约定。
