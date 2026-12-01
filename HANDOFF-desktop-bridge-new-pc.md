# DSH Pet 新电脑桌面接口缺失：合并发布交接

记录日期：2026-10-02。面向正在本工作区修改美工、准备统一发布的会话。

**v1.2.0 已发布，免补丁流程见第 10 节。** 下方 1–8 节保留最初交接时的状态，第 9 节为上一版结果。

## 1. 用户决定与本次交接范围

用户的新电脑为 **Windows，DSH Desktop v0.2.0-rc.2**。启用“独立桌面宠物”后，设置页提示：

> 当前宿主没有桌面窗口接口，宠物仍显示在应用内。

用户要求本会话先写交接报告，由美工会话完成后将桌面补丁整合进主包，一起发布。本次交接只新增本文档，没有修改美工、插件代码或宿主，没有部署、重启或发布。

**现成的是底层宿主补丁程序；适合新电脑直接使用的安装入口尚未实现。不要把“已定位、已有底层补丁”写成“新电脑安装器已经完成”。**

## 2. 已确认的原因及证据

`src/client/PlaybackSettings.tsx:99` 的判断为：

```tsx
{!window.dshPetDesktop && <div>当前宿主没有桌面窗口接口，宠物仍显示在应用内。</div>}
```

所以该提示表示主界面未获得 `window.dshPetDesktop`，并非用户忘记勾选，也不是美工资源造成的。插件可退回应用内显示，但不能仅靠网页插件创建独立 Electron 桌面窗口。

旧电脑的独立窗口来自另外安装的 **DSH 宿主 app.asar 补丁**。普通插件市场安装虽然会携带 `desktop/` 文件，却不会自动修改宿主 preload/main。因此，仅把插件 tgz 安装到新电脑，不会自动获得这套接口。

目前尚未读取新电脑的安装路径、app.asar 或 SHA256，也未在新电脑运行验证。还应确认用户打开的是原生 DSH Desktop；接口只注入原生主框架的 `dsh-app://app`，浏览器访问的网页不会有它。

| 项目 | 当前状态 |
| --- | --- |
| 用户提供的系统、宿主版本 | Windows / 0.2.0-rc.2 |
| 接口缺失的代码条件 | 已确认 |
| 底层 ASAR 补丁程序 | 已存在，旧电脑有部署历史 |
| 新电脑具体构建是否受支持 | 未知，必须检查实际归档 |
| 可移植安装器、检查/回滚入口 | 尚未实现 |
| 新电脑安装、最小化实测 | 尚未执行 |

## 3. 现有代码入口

以下路径相对本报告所在工作区；行号可能随并行修改变化。

| 文件 | 用途 |
| --- | --- |
| `desktop/patch-desktop.cjs` | 校验原归档，生成单独的宿主补丁归档 |
| `desktop/pet-main.js`、`pet-layout.js` | 原生窗口、会话同步及布局运行时 |
| `desktop/pet-preload.cjs`、`pet-window.html` | 独立窗口桥接与入口 |
| `desktop/overlay.js`、`overlay.css` | 已构建的独立窗口前端；合并后须重新构建 |
| `src/client/desktop-bridge.d.ts` | `dshPetDesktop` / `dshPetOverlay` 接口定义 |
| `src/client/index.ts` | 主窗口桥接、桌面模式与应用内模式衔接 |
| `src/client/PlaybackSettings.tsx` | 设置项、接口缺失提示 |
| `README.zh.md`、`docs/desktop-refined-pet.md` | 当前安装边界及低层补丁/回滚说明 |

底层调用形式已经存在，但它只负责生成归档，**不是完整安装命令**：

```text
node desktop/patch-desktop.cjs <原始app.asar> <单独输出的app-patched.asar>
```

当前实现会：

1. 拒绝输入输出同路径，并校验输入归档 SHA256 白名单。
2. 在 `lib/main.js` 安装桌宠窗口逻辑，复用宿主认证后的后端请求，并设置 10 秒超时。
3. 在 `lib/preload-app.cjs` 仅向原生主框架暴露 `configure`、`state`、`resetPosition`，转发打开会话事件。
4. 保留 `dsh-app-boot` 重复模块实例导致设置根 Include 查找失败的兼容修复。
5. 将上表六个桌面运行时文件嵌入 `lib/dsh-pet/`，重新生成偏移及完整性信息。

应保留窄接口、来源和发送者校验、隔离与沙箱。不要为了方便安装而给渲染器开放 Node、任意文件访问或通用请求代理。

## 4. 必须处理的兼容性缺口

### 4.1 版本字符串不足以判定可打补丁

补丁依赖归档结构和已知代码锚点。同为 `0.2.0-rc.2`，不同来源或已经修改过的 app.asar 仍可能不兼容。新机应先检查实际 SHA256；未知归档应输出清晰诊断并停止写入，不能删除白名单检查或仅凭版本放行。

当前白名单包含此前 v1.0.3 的本机归档：

```text
ddddf21819f9e89a3529e59ad5b58caf2dfbb879567de862618f9969f6a0c571
```

但未包含旧电脑 v1.0.4 / v1.0.5 部署记录中的归档：

```text
995878d33beae9db4d3e9c6e1069ad71ed52c7726b77ea246403f34fd77bc05c
```

因此，直接对旧电脑当前归档重跑现有补丁器会被拒绝。整合时要处理“未安装 / 已安装且一致 / 已安装但需升级 / 未知归档”四种状态。可以在核对归档后加入精确支持，也可以针对已验证补丁建立严格的版本与文件指纹识别；不可笼统信任所有含有 `dsh-pet` 字符串的归档。

### 4.2 使用实际 Node 可执行文件

旧电脑已确认以下相对安装路径存在，执行 `--version` 返回 `v24.21.0`：

```text
<DSH安装目录>/resources/runtime/primary-runtime/dependencies/node/bin/node.exe
```

安装器可优先使用宿主自带 Node，从而避免要求用户另装 Node，但须检查新机实际路径，并允许显式覆盖或兼容的系统 Node。

不要直接把 `resources/runtime/bin/node.cmd` 当作独立 Node 使用。旧机该脚本依赖宿主预设的 `DSH_DESKTOP_NODE_EXECUTABLE`，外部终端未必具有这个环境变量。

## 5. 建议实现的安装交付

建议新增 `desktop/install-desktop.cjs`，提供 `--check` / `--apply`，以及可覆盖的 `--app-dir`、`--dsh-home`、`--plugin-dir`；另加 Windows 便捷启动入口。文件名及界面由接手会话确定，**这些目前只是方案，并非已有实现**。

按以下顺序实现：

1. 定位真实安装目录、用户选定的数据目录和插件；支持自定义盘符、中文及空格路径。不要复制旧机个人绝对路径。
2. 预检宿主版本、归档哈希、插件身份和桌面文件完整性；识别重复安装及升级，输出明确状态。
3. 检查 DSH 是否仍在运行，包括托盘；提示正常退出后执行，避免在会话运行中强杀或覆盖被占用的归档。
4. 保存原 app.asar 和校验记录；若涉及 `.dsh` 修改，先完整备份该数据目录。备份不得放进自身被复制的目录。安装器应尽量只改程序归档，保持会话及用户数据原位。
5. 使用**最终合并版本**的桌面运行时构建独立输出归档，验证归档可读、完整性和文件差异。
6. 替换前再次校验输入哈希与进程状态；执行可回滚替换。失败只回滚本次程序变更，不用旧 `.dsh` 覆盖后来产生的会话。
7. 保存安装版本、前后 SHA256、备份位置及恢复方法；重启原生 DSH 后检查桥接和窗口行为。

不要通过静默 npm `postinstall` 修改宿主。插件包应携带安装工具，README 与设置页提供可操作的安装说明；Release 可额外提供同版本安装附件。官方 DSH 更新可能覆盖补丁，需要准确检测并提示重新适配。

正常补丁的归档内容变化应限于以下九个路径；其余文件载荷以及 unpacked/link 条目保持原样。新整合如需扩大范围，须逐项说明原因：

```text
lib/main.js
lib/preload-app.cjs
lib/dsh-pet/pet-main.js
lib/dsh-pet/pet-layout.js
lib/dsh-pet/pet-preload.cjs
lib/dsh-pet/pet-window.html
lib/dsh-pet/overlay.js
lib/dsh-pet/overlay.css
dsh/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js
```

工作区外的 `../verify-asar.cjs` 可参考其逐文件对比方法。旧安装脚本 `../anatomy-repair/` 中含有本机专用路径，不能直接当作便携安装器交付。

## 6. 与美工统一打包：当前最容易遗漏的地方

本次只读检查时，`package.json` 已为 **1.1.0**，模型包含鲸鱼娘、MIKU、商务小蓝鲸。应继续接手会话的最新版本，最终版本号由统一发布确定；不要从旧阶段目录覆盖回 v1.0.5 或单模型状态。

**旧发布辅助脚本存在硬编码资产清单：**

- `../package-anatomy-pet.cjs:6` 只复制 `assets/whale-refined` 与 `assets/decorations` 等旧路径。
- `../publish-anatomy-pet.cjs:28` 的上传源清单只覆盖鲸鱼娘及旧 artwork 目录。
- 虽然当前 `package.json.files` 已含 `assets/miku`、`assets/blue-whale-business`，经过上述旧中间目录构建/上传仍会漏掉新模型。

发布前必须更新或替换这些清单，检查最终 tgz 和发布仓库实际内容，不能只看 `package.json`。同时从最终源码重新构建 `desktop/overlay.js` / `.css` 及需要更新的桌面运行时；补丁器读取的是这些现成文件，旧文件会让原生窗口继续运行旧逻辑。

保留自有插件身份 `dsh-pet-copilot`、仓库 `ltmroberthk915/dsh-pet`，市场下载入口仍为：

```text
https://github.com/ltmroberthk915/dsh-pet/releases/latest/download/dsh-session-pet.tgz
```

不要回到上游 `@linxin666/dsh-pet` 的安装源。建议先产出最终包，完成安装验证后统一发布一次。本报告本身不是运行所必需的文件，可留在开发工作区。

## 7. 发布前验收

安装器至少覆盖以下场景，并记录哪些是模拟测试、哪些为真实设备测试：

- 已知原版归档首次安装；已集成版本重复运行和升级；未知哈希不写入。
- DSH 未退出、备份失败、写入失败时保持原安装可恢复。
- 未装系统 Node、自定义安装及数据路径、中文空格路径。
- 不覆盖宿主已有的其他已验证修改；官方更新后的缺接口状态能正确提示。

功能回归应确认：

- 原生主窗口获得 `window.dshPetDesktop`，非授权页面没有该接口。
- 开启独立宠物后，DSH 最小化/隐藏仍显示，退出 DSH 后关闭；应用内没有重复一只。
- 多会话切换、大/小宠物、查看完成会话后的回收、点击拖动不闪退；小宠物不弹气泡。
- 左右跑动均跟随对应会话 tok/s，`k×tok/s+b` 的两参数仍可保存；大小和气泡字号保存正常。
- 所有最终模型和配色均能从发布包加载，共享喂食/亲密度、低功耗处理及已有 computer-use 兼容行为保留。

历史参考：v1.0.5 阶段曾有 610 项通过、2 项跳过的所选回归测试，74 项隔离原生检查及两项 TypeScript 检查通过。这些只属于旧版本，不代表当前 1.1.0 或未来安装器已验证。旧发布与安装回执位于 `../../outputs/dsh-pet-anatomy-repair/`，可供核对；新电脑仍需单独实测。

## 8. 接手时的最短执行清单

保留正在修改的全部美工与功能 → 复用并完善现有 ASAR 补丁及安装入口 → 处理已安装归档的识别与升级 → 修正新模型打包清单 → 重建最终桌面运行时 → 完成安装器和功能回归 → 将安装说明、工具与最终主包一起发布。

不要从旧电脑复制整个 `.dsh`、账户数据或整套 app.asar 到新电脑来代替可移植安装；应针对新机实际宿主应用经过验证的兼容补丁。

## 9. 落实与发布结果

2026-10-02 已完成并推送到 `desktop-refined-pet`，提交 `195a4b2f881c7c620bf5bdaa0e4342381021b0d1`。[v1.1.1 Release](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.1.1) 已设为 Latest，原市场下载地址继续提供最终主包。

- 新增 `desktop/install-desktop.cjs`、`Install-Desktop.ps1`，支持检查、应用、旧版升级、重复安装和收据回滚；自动定位与自定义路径、宿主 Node、运行进程重检、备份和替换失败恢复均已实现。
- 保留精确归档白名单；旧版 v1.0.5 的 `995878…` 已逐文件核对纳入支持。10 个已审查输入归档均生成并校验最终输出，运行时文件清单随包封存。
- 主包保留鲸鱼娘、MIKU、商务小蓝鲸及 655 个声明资源；桌面补丁包含最终渲染器。新增 Windows 安装说明，缺少桥接的设置页提供直接入口。
- 本轮 155 项相关功能测试、120 项隔离 Electron 检查、17 项安装器检查通过，源码及测试 TypeScript 检查通过。安装器验证使用真实归档的隔离副本，未替换正在运行的本机 DSH，未在新电脑现场执行。
- 主包、约 95 KiB 桌面工具附件和 `SHA256SUMS` 已上传；远端 SHA256、发布标签目标提交与 Latest 指向均已核对。

主包 SHA256：`4b8eee51b5c64104dde586a09f30b6b8d313c03054525ede1b087ab0bcef449b`。

后续新电脑操作见 [Windows 安装与回滚](docs/install-desktop-windows.md)：先安装同版主插件，执行 `-Mode Check`，正常退出 DSH 后执行 `-Mode Apply`。新机实际构建仍以校验结果为准。

## 10. 用户实装报告后的自动窗口方案（v1.2.0）

2026-10-03：用户要求新电脑安装插件后直接获得独立窗口，并提供另一台电脑的实装报告。报告确认 Git `prepare`、嵌套 pnpm 与人工退出打补丁是主要安装障碍。

本轮改为插件启动独立 Electron 进程：仅复制并校验宿主运行文件到用户缓存，使用插件自己的应用入口和渲染器，不复制或替换宿主 app.asar。用户无需运行补丁脚本、退出 DSH 或请求 Agent。旧桥接窗口在客户端切换时停用；三个形象和原养成记录继续使用。设置页提供启动状态、重试和归位。私有本地服务带一次性凭证和固定宠物接口，独立进程不继承宿主的提供商密钥。

自动窗口已在本机隔离环境验证：167 项相关回归、120 项原有原生检查、22 项自动窗口与生命周期检查、17 项历史安装器检查及两项 TypeScript 检查通过；真实宿主归档哈希保持不变。新机仍未直接操作。停用插件及正常/异常退出 Host 均会清理独立窗口。

Release 主包为预编译包；Git 分支也提交运行所需的 lib 文件并移除 prepare，避免消费者构建。仓库保留开发和 CI 使用的 packageManager 声明，Release 包删除该声明。用 DSH 的 Node 24.21.0 / pnpm 11.7.0 和 strictDepBuilds=true 在空白目录安装主包成功；旧 1.1.1 Git 提交可复现原报告的构建拒绝，新 Git 源不需要构建白名单。另修复旧 invariant 导出引用未打包分块的问题。

正常安装说明已重写为免补丁流程；旧安装器仅作为历史维护工具保留，其 Check 增加内存干跑和输出哈希验证。当前没有 npm 登录凭据，继续通过 GitHub 预编译 Release 分发。

已发布 [v1.2.0](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.2.0)，Latest 和原市场下载入口均指向新版。提交 `c91fc8d343f7bb5ab0d2352b1d9c0ee9218dfbd5`；Git 网络断开后通过 GitHub Git Data API 上传，逐项验证了文件树、父提交、作者与时间戳。API 规范化了提交元数据，本地与远端已同步，源码内容相同。

本地完整包：`output/dsh-session-pet-1.2.0.tgz`，146139977 字节，SHA256 `a91776bb45e7e80a661f381b3b9156dbf72c50b3efc194e860d8e04ef2349747`。远端文件大小和 SHA256、发布标签与 Latest 均已核对，凭据在 `output/release-v1.2.0/published.json`。最终 Git 安装（含开发用 packageManager 声明）也在空白目录和严格构建策略下通过，不触发嵌套构建。

## 11. 本机实装完成（2026-10-03）

按用户要求，先卸载本机 `desktop` profile 的 1.0.5，再从已校验的本地 Release 包安装 1.2.0。`web` profile 同步安装 1.2.0。安装源保存在 `C:/Users/Ming/.dsh/vendor/dsh-session-pet-1.2.0.tgz`，不依赖开发工作区中的临时文件。

操作前完整备份 `.dsh` 至 `D:/BuyKey/dsh-backup-pet-1.2.0-20261003-0105`。插件市场原有的 `dshmarket@1.66.7` 安装重试因桌宠旧 GitHub URL 超时而长期占锁，已通过市场自身取消接口结束；市场仍为 1.66.7。随后桌宠卸载返回成功，新版安装使用 DSH 自带 CLI、pnpm 与离线本地包。

确认没有执行中的 Agent 后，正常退出并重新启动原生 DSH，清除旧插件模块缓存。真实运行的 `/api/pet/desktop/status` 返回 `supported: true`、`state: ready`、`active: true`、`version: 1.2.0`，新 `DshPetDesktop.exe` 由当前原生 Host 启动。界面可见新版鲸鱼娘；主窗口最小化后独立进程与状态仍正常。三个内置形象均由运行中的 API 返回。

`pet.json`、desktop `cordis.patch.yml` 和宿主 `app.asar` 的 SHA256 与操作前完全一致；鲸娘名称、116 点亲密度、喂食/互动计数和显示配置保留。未运行历史 ASAR 补丁安装器。本机验证记录为 `output/local-install-receipt-1.2.0.json`；另一台新电脑仍未现场操作。

## 12. v1.3.0 动画与长按修复（2026-10-03）

小蓝鲸改为尾鳍上下摆、胸鳍配合划水的八帧游泳，左右一致；从完整源图提取主体，修复旧切格截头截尾，并缩小轮廓留出边距。鲸鱼娘 126→252，MIKU 128→256，小蓝鲸 36→72，共 580 帧，保持动作周期。内置 ImageGen 分组生成的画稿和提示词在 `artwork/motion-v1.3.0/`。

MIKU 按下即进入抓取状态；抓住时阻止空闲/异步动作覆盖；原生窗口按系统光标绝对位移移动，静止时不重复移动窗口。532 项测试通过、1 项跳过，两项类型检查通过，124 项原生检查（含长按 15 秒不下移）及 22 项自动窗口生命周期检查通过。见 `output/motion-v1.3.0/verification-summary.json`。

本机 desktop/web 两个 profile 已用官方内置 CLI 更新至 1.3.0。操作前完整备份 `D:/BuyKey/dsh-backup-pet-1.3.0-20261003-0244`（29,009 文件），宿主正常退出再启动，独立窗口 ready/active 1.3.0，主窗口最小化后保持运行。大小 157、位置 right=290/bottom=153、所选小蓝鲸及 118 亲密度保留；`cordis.patch.yml` 和宿主 ASAR 字节不变。启动时宿主重新应用原已保存的播放设置（tick、20 FPS 回退、k=0.166666666667、b=4），因此 pet.json 的播放字段与重启前运行态不同；未用旧备份覆盖用户配置。见 `output/local-install-receipt-1.3.0.json`。

安装包 `output/dsh-session-pet-1.3.0.tgz`，315,721,615 字节，SHA256 `317f642b4f247df88902a2024e80a7603a8331e885e7ccd381f8fdf75ff90e60`。源码与 Release 均已发布，以 `output/release-v1.3.0/published.json` 为远端验证凭据。

网络恢复入口：源码使用 `node output/push-binary-api-v1.3.0.mjs` 按 Git blob SHA 断点续传（缓存 `output/git-api-v1.3.0/uploaded-blobs.json`），远端提交必须与本地 tree 完全一致；随后 `node output/publish-release.mjs` 上传并校验 Release 资产。重复执行会检查已经上传的对象，避免全量重传。

最终远端校验（2026-10-03 03:34）：`desktop-refined-pet` 分支、`v1.3.0` tag 与 Release 均指向 `6f794558da6bed4ed56da35d73b07cbe5c9591ca`，源码 tree 为 `a279c082bc99127c7a7942f317a53f66d90fb25b`；已成为 latest。发布页：https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.3.0。安装包服务器返回的 SHA256 与本机包完全一致。
