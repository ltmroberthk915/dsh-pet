# DSH 多会话桌宠

**每条活跃对话一只桌宠。谁还在忙，谁已收工，一眼就能看见。**

你在一个对话里改代码，另一个对话在跑测试。当前对话的桌宠会放大，其他桌宠缩小后留在旁边，继续用动作显示各自的进度。想看结果，点状态气泡就能回到对应对话。

[English](README.md) · [下载 1.8.3](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.3) · [查看该版本源码](https://github.com/ltmroberthk915/dsh-pet/tree/v1.8.3)

## 克劳德鱼的工作日

![克劳德鱼从思考、生成命令到读取文件，完成任务后跳起来庆祝](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/claude-fish.gif)

**跑多快，看这条对话的生成速度。** 思考和生成命令时，克劳德鱼会向不同方向跑。你可以设置最低和最高帧率。点状态气泡就能回到对应对话。

![三条对话同时运行，克劳德鱼居中，豆包酱执行命令，Gemini 酱等待审批](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/sessions.gif)

**把重要对话留在桌面。** 右键选择「保持对话专宠」，切走后也能继续看进度。只想看文字时可以开启纯气泡模式。

![右键打开克劳德鱼的紧凑看板，切换到玩法页，再回到常用操作](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/panel.gif)

**右键打开看板。** 点齿轮，或在桌宠获得焦点后按 `Alt + ,` 打开设置。点「玩法」可以进入原版动作库。

![按住打工中的克劳德鱼拖动，松手后在新位置继续打工](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/drag.gif)

**打工时也能换位置。** 按住拖动，松手后继续打工，计时和结算不受影响。

动图使用 1.8.2 的桌宠组件和示例对话录制，背景与说明文字用于演示。默认保留你手选的形象，也能按模型匹配或单独指定对话角色。

**[1.8.3 更新说明](docs/release-notes/v1.8.3.md)**　多宠物模式新增 12 套发色与服装搭配，保留原画肤色。同一条对话保持同一种配色。

[全部 19 个形象](docs/screenshots/characters.png) · [小蓝鲸看板](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/v1.8.2/docs/screenshots/business-whale.png) · [1.8.3 更新说明](docs/release-notes/v1.8.3.md)

## 安装与更新

从 [GitHub Release](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.3) 下载预编译包，按下方步骤安装。npm 收录 1.8.3 后，也可在 **设置 → 插件 → 添加插件** 输入 `dsh-pets-multiworkers@1.8.3`。独立桌面窗口需要 Windows 版 DSH Desktop。

本项目由 ltmroberthk915 基于 [zhu1090093659/dsh-pet](https://github.com/zhu1090093659/dsh-pet) 独立维护，沿用 Apache-2.0 及原素材署名。两个插件共用 `pet` 槽位，请只安装其中一个。仅在可信环境中使用。

终端诊断应使用**桌面安装目录中的 CLI**，不要依赖 PATH 上的旧全局 dsh：

```powershell
$dsh = "$env:LOCALAPPDATA/Programs/DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd"
& $dsh plugin --profile desktop why dsh-pets-multiworkers
```

自定义安装位置时，把 $dsh 改为那个安装目录下 resources/runtime/cli/bin/dsh.cmd 的完整路径。不要把 resources/runtime/bin 加入全局 PATH。

离线包从对应 Release 下载 `dsh-pets-multiworkers-1.8.3.tgz`，按 `SHA256SUMS.txt` 核对后，用带包名的本地目标安装：

```powershell
& $dsh plugin --profile desktop add 'dsh-pets-multiworkers@file:C:/Downloads/dsh-pets-multiworkers-1.8.3.tgz'
```

替换示例路径为实际下载位置。无需自行 pack 或安装 pnpm。Web 宿主使用 web profile。

**首次新增 bundle 可以热加载。** 替换已加载版本、收到 `restart-required` 或界面仍在使用旧客户端时，保存工作后完整退出并重开 DSH；热加载成功时无需为安装本身重启。

## 旧包名迁移

1.5.0 把 `dsh-pet-copilot` 更名为 `dsh-pets-multiworkers`。先备份 DSH，在目标 profile 移除 `dsh-pet-copilot`（以及更早的 `@ltmroberthk915/dsh-pet`、`@linxin666/dsh-pet` 行）并安装新包，再运行 Release 的 `dsh-pet-profile-migration-1.5.0.zip` 内迁移启动器，也可使用已安装包的 scripts 目录。**只保留 pet 行 ID 不足以迁移配置，DSH 还匹配 name。**

迁移器用真实宿主合成配置，备份后只修改该 profile 中 pet 覆盖项的旧名称。配置、禁用状态、注释、其他插件及共享 home 补丁保持不变。旧项与后来保存的新设置冲突、存在别名、并发编辑，或 profile 中已存在多条历史 pet 行时会停止说明原因（避免生成重复匹配行）。名字和养成数据仍保存在原 pet.json 中。详见 [新机与迁移说明](docs/fresh-install-v1.5.0.md)。

## 发布

先将已验收的包发布到 npm 的 `next`。从官方源安装该精确版本，核对包名、已装版本及完整性后即可执行 `node scripts/release-channel.mjs promote 1.8.3 <安装回执.json>`，再回读 `latest`。首次发布包名时使用 `initialize-latest`。

## 构建与验证

使用 pnpm 11.7.0：依次运行 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm typecheck`、`pnpm test`、`pnpm build`，随后执行 `node scripts/build-desktop-manifest.mjs` 与 `node scripts/package-companions.mjs`。

发布包不含开发源码、测试或安装脚本，并重新解包验证全部素材及 JavaScript 入口。配置迁移使用实际 loadProfileDirectory 与 composeEntries；安装验证使用隔离 profile、缓存、store、官方管理器和市场桥接。测试 registry、公共 npm 和市场目录结果分别记录，不代替另一台新机器的验收。详见 [Windows 说明](docs/install-desktop-windows.md)。
