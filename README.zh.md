# DSH 多会话桌宠

**每条活跃对话一只桌宠。谁还在忙，谁已收工，一眼就能看见。**

你在一个对话里改代码，另一个对话在跑测试。当前对话的桌宠会放大，其他桌宠缩小后留在旁边，继续用动作显示各自的进度。想看结果，点状态气泡就能回到对应对话。

[English](README.md) · [下载 1.8.1](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.1) · [查看该版本源码](https://github.com/ltmroberthk915/dsh-pet/tree/v1.8.1)

## 截图

![五条对话并行，中央的蓝毛大肥鱼正在运行 npm test，其他四只桌宠缩小显示](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/sessions.png)

**从思考到完成**　看 Claude 酱思考、执行测试命令，再跳起来庆祝完成。生成内容时，左右跑动的速度可以跟随这条对话的 tok/s，也可以设置帧率上下限。

![Claude 酱先思考，再执行测试命令，最后跳起来庆祝任务完成](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/work-phases.png)

**让重要对话留在桌面**　右键点开看板，选「保持对话专宠」。即使看完结果再切走，它也会留在原处。只想看进度时，还可以切到纯气泡模式。

![小蓝鲸（商务版）的右键看板，包含补充能量、保持对话专宠和隐藏](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/business-whale.png)

**19 个形象**　小蓝鲸、鲸鱼娘、蓝毛大肥鱼和 16 位 AI 姐妹都在这里。默认保留你选的形象。也可以开启「按模型自动换形象」，再为特定对话单独指定角色。

![按插件内名称排列的全部 19 个桌宠形象](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/characters.png)

以上用1.7.5 的桌宠组件和示例会话在演示壁纸上截取。动作对照和角色一览为并排展示。

**版本说明**　[1.8.0](docs/release-notes/v1.8.0.md) 默认固定手选形象，并加入工作动画和原版动作库。[1.8.1](docs/release-notes/v1.8.1.md) 降低了多个独立窗口的内存占用。

## 安装与更新

在 **设置 → 插件 → 添加插件** 输入 `dsh-pets-multiworkers`，也可以从 [GitHub Release](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.1) 下载预编译包。独立桌面窗口需要 Windows 版 DSH Desktop。

本项目由 ltmroberthk915 基于 [zhu1090093659/dsh-pet](https://github.com/zhu1090093659/dsh-pet) 独立维护，沿用 Apache-2.0 及原素材署名。两个插件共用 `pet` 槽位，请只安装其中一个。仅在可信环境中使用。

终端诊断应使用**桌面安装目录中的 CLI**，不要依赖 PATH 上的旧全局 dsh：

```powershell
$dsh = "$env:LOCALAPPDATA/Programs/DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd"
& $dsh plugin --profile desktop why dsh-pets-multiworkers
```

自定义安装位置时，把 $dsh 改为那个安装目录下 resources/runtime/cli/bin/dsh.cmd 的完整路径。不要把 resources/runtime/bin 加入全局 PATH。

离线包从对应 Release 下载 `dsh-pets-multiworkers-1.8.1.tgz`，按 `SHA256SUMS.txt` 核对后，用带包名的本地目标安装：

```powershell
& $dsh plugin --profile desktop add 'dsh-pets-multiworkers@file:C:/Downloads/dsh-pets-multiworkers-1.8.1.tgz'
```

替换示例路径为实际下载位置。无需自行 pack 或安装 pnpm。Web 宿主使用 web profile。

**首次新增 bundle 可以热加载。** 替换已加载版本、收到 `restart-required` 或界面仍在使用旧客户端时，保存工作后完整退出并重开 DSH；热加载成功时无需为安装本身重启。

## 旧包名迁移

1.5.0 把 `dsh-pet-copilot` 更名为 `dsh-pets-multiworkers`。先备份 DSH，在目标 profile 移除 `dsh-pet-copilot`（以及更早的 `@ltmroberthk915/dsh-pet`、`@linxin666/dsh-pet` 行）并安装新包，再运行 Release 的 `dsh-pet-profile-migration-1.5.0.zip` 内迁移启动器，也可使用已安装包的 scripts 目录。**只保留 pet 行 ID 不足以迁移配置，DSH 还匹配 name。**

迁移器用真实宿主合成配置，备份后只修改该 profile 中 pet 覆盖项的旧名称。配置、禁用状态、注释、其他插件及共享 home 补丁保持不变。旧项与后来保存的新设置冲突、存在别名、并发编辑，或 profile 中已存在多条历史 pet 行时会停止说明原因（避免生成重复匹配行）。名字和养成数据仍保存在原 pet.json 中。详见 [新机与迁移说明](docs/fresh-install-v1.5.0.md)。

## 冷却策略与发布查询

DSH 0.2.0-rc.2 / pnpm 11.7.0 的**默认非严格配置**可能安装刚发布的版本并自动写入单版本 minimumReleaseAgeExclude。显式设置 minimumReleaseAge: 1440、未同时关闭严格行为时，未成熟版本会被拒绝。minimumReleaseAgeStrict: true 下，精确版本和 npm tgz URL 也不能绕过门槛；用户设置更长的冷却继续有效。默认安装成功不能证明严格配置通过，也不是所有用户都必须等 24 小时。

已有正式版本时，先发 npm next，保留原 latest；至少满 24 小时并通过无例外的严格 registry 安装后才推广 latest。首次发布单独初始化：npm 会自动创建 latest，且不接受删除；暂存发布最初指向空的 0.0.0-stage。官方源首次安装和同版本重复安装均通过后，把 latest 初始化为第一个真实版本，同时保留 next。初始化命令拒绝已有任何更早真实版本的包。项目不会修改用户全局安装策略。

重复添加同一版本另有锁文件检查：隔离实测 1.3.2 → 1.3.3 升级成功后，立即再添加 1.3.3 会报 `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`，已有单版本例外也不保证通过。已装版本和 bundle 选择保留；不要因此删除用户锁文件或关闭全局冷却。首次安装、升级、重复安装分别验收。

已定位到 pnpm 11.7.0 只采用同一包的第一条匹配规则：把两个版本分别写成两条例外，可能忽略后面的版本。若两个精确版本本来就已获准，可将原有两条合并为一条，例如旧包的 `dsh-pet-copilot@1.3.2 || 1.3.3`（新版本使用新包名），并保留其他规则。CU 的同类隔离复现已验证这种修复，不增加获准版本。Pet 1.3.3 从空环境安装及立即重复安装均通过；这不能代替每一种旧版本升级历史的验证。

维护者运行 `node scripts/release-channel.mjs check 1.5.0`。仅检查时可设置 `DSH_PET_REGISTRY=https://registry.npmmirror.com`，输出会标明 registry 与 authoritative。网络失败会注明查询源，不会误判成未发布。promote 始终忽略镜像设置，重新查询 npm 官方源，并要求成熟后的严格安装回执。

## 构建与验证

使用 pnpm 11.7.0：依次运行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm typecheck`、`pnpm test`、`pnpm build`，随后执行 `node scripts/build-desktop-manifest.mjs` 与 `node scripts/package-companions.mjs`。

发布包不含开发源码、测试或安装脚本，并重新解包验证全部素材及 JavaScript 入口。配置迁移使用实际 loadProfileDirectory 与 composeEntries；冷却验证使用隔离 profile、缓存、store、官方管理器和市场桥接。测试 registry、公共 npm 和市场目录结果分别记录，不代替另一台新机器的验收。详见 [Windows 说明](docs/install-desktop-windows.md)。
