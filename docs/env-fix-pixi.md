# 环境修复记录：pixi.js 8.21.0 残缺

> 发生时间：2026-12-01（本次会话开始前就已存在）
> 影响：`pnpm typecheck` / `tsc -b` 报 `Cannot find module 'pixi.js'`
> 状态：**已修复**

## 症状

```
src/client/renderers/live2d/vendor-entry.ts(13,48): error TS2307:
  Cannot find module 'pixi.js' or its corresponding type declarations.
```

## 根因

`node_modules` 是指向共享 pnpm 仓库的 junction：

```
dsh-pet/node_modules  →  work/github-publish/node_modules
pixi.js  →  .pnpm/pixi.js@8.21.0/node_modules/pixi.js
```

该存储目录**只剩一个 `lib/`，里面是 23 个 11 字节的 `export {};` 空壳**，
`package.json`、`lib/index.js`、`lib/index.d.ts` 全部丢失。
目录时间戳 `2026/11/28 01:14`，早于本次会话。

对照同 store 下的 `clsx` 等包：`package.json` 完好 → 是**单个包的损坏**，不是整体问题。

## 修复过程

1. 从 registry 读 `pixi.js@8.21.0` 元数据，确认 `main: lib/index.js`、
   `types: lib/index.d.ts`、`dist.tarball`、`dist.integrity`。
2. 下载 tarball（14.9 MB），**先校验**：
   - SHA1 `450fcf0a473e5ebe03f9c58cff2b017284671655` ✅
   - SHA512 base64 `GJ/KqBtUuWDBPMQu2D0ZHsRCYOcWRjjKrpyC+3jPQI5JTqHMC5dH8l9sSyvoUT4qJidvRzs1fwFWRWceno2Ltw==` ✅
3. 把残缺目录**重命名**为 `pixi.js.broken-backup`（不删除，可回退）。
4. 解包 tarball 到原路径，核对 3725 个文件 / 71.8 MB，与包内容一致。
5. 验证三个导出可解析：`Application` / `Point` / `extensions` 均为有效值。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| `tsc -p tsconfig.json --noEmit` | ✅ 9.5s，exit 0 |
| `tsc -b --pretty false` | ✅ exit 0 |
| `tsc -p tsconfig.test.json` | ✅ 6.4s，exit 0 |
| `vitest run` | ✅ **53 文件 / 608 测试全通过** |
| `node scripts/build-local.mjs` | ✅ 正常产出 |

## 已知的环境怪癖（不是代码问题）

`pnpm typecheck` / `pnpm test` 这类 **pnpm 包装层在本机可能挂起**
（CPU 归零、无输出）。直连等价命令均正常：

```powershell
# 代替 pnpm typecheck
node node_modules/typescript/bin/tsc -b --pretty false
node node_modules/typescript/bin/tsc -p tsconfig.test.json --pretty false

# 代替 pnpm test
node node_modules/vitest/vitest.mjs run
node --test scripts/test-runtime-cache.mjs
```

## 回退方法

如需还原到修复前状态：

```powershell
$base = "C:\Users\Ming\Documents\Codex\2026-10-01\new-chat\work\github-publish\node_modules\.pnpm\pixi.js@8.21.0\node_modules"
if (Test-Path "$base\pixi.js") { Remove-Item "$base\pixi.js" -Recurse -Force }
Rename-Item "$base\pixi.js.broken-backup" "pixi.js"
```

备份目录 `pixi.js.broken-backup` 目前**保留未删**，确认新包稳定后可自行清理。
