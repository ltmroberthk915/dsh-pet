# DSH Pets · One companion per conversation

**See which conversations are still busy and which have finished.**

Work on a fix in one conversation while another runs tests. The focused pet stays large, and smaller pets keep acting out what the other sessions are doing. Click a status bubble to return to its conversation.

[中文说明](README.zh.md) · [Download 1.8.3](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.3) · [Source for this release](https://github.com/ltmroberthk915/dsh-pet/tree/v1.8.3)

## A workday with Claude Fish

![Claude Fish thinks, generates a command, reads files and jumps for joy when the task finishes](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/claude-fish.gif)

**Watch the direction and pace.** Claude Fish runs one way while thinking and the other while generating a command. The pace follows that conversation’s token rate, within the frame limits you set. Click a bubble to reopen its conversation.

![Three sessions with Claude Fish in focus while Doubao runs a command and Gemini waits for approval](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/sessions.gif)

**Keep a conversation in view.** Right-click its pet and select **保持对话专宠** to keep it visible when you switch away. You can also show just the status bubbles.

![The compact Claude Fish panel switches to Play and back to the main controls](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/panel.gif)

**Right-click for quick controls.** Click the gear or press `Alt + ,` while the pet has focus to open settings. Find the original animations under Play.

![Move Claude Fish during a work round and release to resume at the new spot](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/ee0de4415fe899eff6587015b1a1472973c0c285/docs/screenshots/drag.gif)

**Move a pet during a work round.** Drag Claude Fish to a new spot and release to continue. The timer and rewards stay intact.

Recorded with the 1.8.2 renderer and sample conversations on a demo background with added captions. Keep your chosen pet, match characters to models or pick one per conversation.

**[New in 1.8.3](docs/release-notes/v1.8.3.md)** Multi-pet mode adds 12 hair and outfit combinations that preserve skin tones. Each conversation keeps its own look.

[All 19 characters](docs/screenshots/characters.png) · [Business whale panel](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/v1.8.2/docs/screenshots/business-whale.png) · [Release notes](docs/release-notes/v1.8.3.md)

## Installation

Download the prebuilt archive from [GitHub Releases](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.3) and follow the local installation steps below. Once 1.8.3 is available on npm, you can also enter `dsh-pets-multiworkers@1.8.3` in **Settings → Plugins → Add plugin**. Native windows require DSH Desktop on Windows.

This fork of [zhu1090093659/dsh-pet](https://github.com/zhu1090093659/dsh-pet) is maintained by ltmroberthk915 under Apache-2.0 with artwork credits preserved. Both plugins share the `pet` slot, so install only one. Use it in a trusted environment.

Use the Desktop installation's exact CLI, rather than an older global dsh:

```powershell
$dsh = "$env:LOCALAPPDATA/Programs/DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd"
& $dsh plugin --profile desktop why dsh-pets-multiworkers
```

For a custom installation, point $dsh to its resources/runtime/cli/bin/dsh.cmd. Do not add resources/runtime/bin to the global PATH. Download `dsh-pets-multiworkers-1.8.3.tgz`, verify SHA256SUMS.txt, then install a named local target, replacing the example path:

```powershell
& $dsh plugin --profile desktop add 'dsh-pets-multiworkers@file:C:/Downloads/dsh-pets-multiworkers-1.8.3.tgz'
```

Users need not pack the repository or install pnpm. Use web for a web host. First-time bundle additions can hot-load. Fully quit and reopen DSH for a loaded-version replacement, restart-required receipt or stale client UI; successful hot-loading does not itself need a restart. Native companions use the existing Desktop runtime without patching app.asar or installing another Node/Electron/PowerShell runtime.

## Rename migration

Version 1.5.0 renames `dsh-pet-copilot` to `dsh-pets-multiworkers`. Back up DSH, remove the old `dsh-pet-copilot` bundle (and any older `@ltmroberthk915/dsh-pet` / `@linxin666/dsh-pet` row) from the selected profile, then install the new name. Run the launcher from the Release's `dsh-pet-profile-migration-1.5.0.zip` or the installed scripts directory. DSH matches overrides by both row ID and package name, so keeping only `id: pet` does not preserve settings saved under the old name.

The tool validates real Host composition, backs up the patch, and changes only matching name scalars in one profile. Config, disabled state, comments and other plugins survive. The shared home patch is never rewritten. Conflicts with newer settings, aliases or concurrent edits stop the operation; a profile that already carries more than one inert legacy pet row is stopped for review instead of producing duplicate matching rows. Care data remains in the original pet.json. See the [migration guide](docs/fresh-install-v1.5.0.md).

## Publishing

Publish the verified archive to `next`. Install the exact version from the official npm registry and check its identity, installed version and integrity. Run `node scripts/release-channel.mjs promote 1.8.3 <install-receipt.json>` and confirm `latest`. Use `initialize-latest` for a new package name.

## Development

Use pnpm 11.7.0: `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then `node scripts/build-desktop-manifest.mjs` and `node scripts/package-companions.mjs`.

Archives omit development source, tests and consumer lifecycle scripts, and are reopened to validate all served assets and JavaScript entries. Migration tests use actual loadProfileDirectory and composeEntries; installation tests isolate profiles, caches and stores and use the official manager and market bridge. Fixture-registry, public-registry and catalog results are distinct. See the [Windows guide](docs/install-desktop-windows.md).
