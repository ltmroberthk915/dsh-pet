# 1.6.0 实装记录

> 结论：**已实装成功**。desktop profile 从 1.5.1 换成 1.6.0，16 位姐妹在运行时正常加载。

## 1. 结果

| 项 | 值 |
| --- | --- |
| 版本 | 1.5.1 → **1.6.0** |
| tarball | 285.6 MB，SHA256 `3d175c5a…` |
| 安装耗时 | 25.7 s（pnpm） |
| 运行时形象数 | **19**（16 姐妹 + 鲸鱼娘 + MIKU + 小蓝鲸） |
| 姐妹总帧数 | **11,697** |
| 回读校验 | **9/9 全部通过** |

运行时实测（当前 GUI 端口）：

```
GET /api/pet/pets                    -> 19 个形象，16 位均为 renderer=frames2d
GET /pet/gemini/frames/idle/f000_125.webp -> 200 image/webp 10.2 KB
GET /pet/qwen/frames/idle/f000_125.webp   -> 200 image/webp 10.1 KB
GET /pet/grok/frames/idle/f000_125.webp   -> 200 image/webp 11.7 KB
GET /pet/ernie/frames/idle/f000_125.webp  -> 200 image/webp  9.1 KB
GET /pet/gemini/pet.json             -> 18 tracks, phases.idle=idle
```

桌面端已在用新形象（`$DSH_HOME/pet.json` 里 `petId=yuanbao`）。

## 2. 实装过程（自动）

`scripts/install-pet-1.6.0.ps1` 把活交给一个 **Win32_Process 子进程**——它的父进程是
`WmiPrvSE.exe` 而不是 DSH，所以宿主退出不会把它带走。它按顺序做：

1. 轮询等待承载 profile 的宿主进程退出（默认 300 s）
2. 记录已装包的逐文件 SHA256 + 复制 profile 三件套到 `$DSH_HOME/pet-backups/<时间戳>/`
3. `dsh plugin --profile desktop add dsh-pets-multiworkers@file:<tgz>`
4. 回读 `package.json` 版本，不等于 1.6.0 就停
5. 用**不带参数**的启动器重开 DSH（等同双击，profile 由它自己推导）

日志：`%TEMP%\dsh-pet-install\install-<时间戳>.log`

## 3. 踩过的坑（两个，都已修）

**① `-File` 不解析 PowerShell 语法。**
第一版把 PID 列表拼成 `-WaitForPids @(54384)`。`-File` 传参不做表达式求值，
worker 收到字面量 `@(54384)` 后参数绑定失败、静默退出，日志里连启动行都没有。
改成父进程拼 `"54384,54385"` 字符串、worker 自己 `-split ','`。

**② 进程名不可靠，要用命令行识别宿主。**
DSH 的启动器与 desktop host **是同一个 exe**，都在跑；按进程名或
"有没有 `--type=`" 判断会选错，可能等到无关实例、或重启错的那个。
最终判据是命令行里是否含 `profiles\<name>`。

另外验证了一件事：`Invoke-CimMethod Win32_Process Create` 创建的子进程父进程是
`WmiPrvSE.exe`，**确实不受 DSH 退出影响**——这是"全自动"能成立的前提。

## 4. 回滚

```powershell
# 装回的备份（含旧包逐文件哈希与 profile 配置）
C:\Users\Ming\.dsh\pet-backups\20261201-234117\

# 或者退回 npm 上的 1.5.1
dsh plugin --profile desktop add dsh-pets-multiworkers@file:C:/Users/Ming/.dsh/vendor/dsh-pets-multiworkers-1.5.1.tgz
```

源码侧回滚仍是 `./scripts/rollback-ai-sisters.ps1`（见 [ai-sisters-s01-report.md](ai-sisters-s01-report.md)）。

## 5. 下一轮

实装只验证了「素材 + 注册」这层。原计划的 **S2 / S3 / S4 都还没做**：

- **S2**：`DEFAULT_PET_ID` → `gemini`，鲸鱼娘保留但不再默认
- **S3**：`perSessionModels` 默认 `true` + `sessionPets` 持久化 + 用户可选兜底形象
- **S4**：`animationRunFpsCeiling`(60) / `animationRunFpsFloor`(8) 帧率护栏

所以现在 16 位都能选、都能跑，但**默认形象仍是鲸鱼娘**，也还**没有按模型自动分发**。
