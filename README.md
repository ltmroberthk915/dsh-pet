# DSH Pets · One companion per conversation

**See which conversations are still busy and which have finished.**

Work on a fix in one conversation while another runs tests. The focused pet stays large, and smaller pets keep acting out what the other sessions are doing. Click a status bubble to return to its conversation.

[中文说明](README.zh.md) · [Download 1.8.1](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.1) · [Source for this release](https://github.com/ltmroberthk915/dsh-pet/tree/v1.8.1)

## Screenshots

![Five conversations running together with the focused blue maid running npm test](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/sessions.png)

**Follow a task from start to finish.** Here is Claude at three moments in the same conversation. While the model generates content, the running animation can follow that conversation’s tokens per second. You can set minimum and maximum frame rates.

![Claude thinking, running a test command and jumping to celebrate completion](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/work-phases.png)

**Keep an important conversation on screen.** Right-click the pet and select **保持对话专宠** to keep it visible after you read the result and move on. You can also switch to status bubbles alone.

![The business whale’s panel with buttons for energy, keeping the conversation and hiding the pet](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/business-whale.png)

**Choose from 19 companions.** The business whale, whale girl and blue maid join 16 AI sisters. Your chosen character stays fixed by default. Enable model matching to choose a character automatically and override it for individual conversations.

![All 19 characters labeled with their names in DSH](https://raw.githubusercontent.com/ltmroberthk915/dsh-pet/desktop-refined-pet/docs/screenshots/characters.png)

These captures use the desktop renderer from the 1.7.5 market release with sample conversations on a demo wallpaper. The stages and characters are arranged side by side for comparison. Version 1.8.1 updates the work animations and panel.

**Release notes.** [1.8.0](docs/release-notes/v1.8.0.md) keeps the chosen character by default and adds work animations and the original action library. [1.8.1](docs/release-notes/v1.8.1.md) reduces memory use across multiple windows.

## Installation

In **Settings → Plugins → Add plugin**, enter `dsh-pets-multiworkers` or download the prebuilt archive from [GitHub Releases](https://github.com/ltmroberthk915/dsh-pet/releases/tag/v1.8.1). Native windows require DSH Desktop on Windows.

This fork of [zhu1090093659/dsh-pet](https://github.com/zhu1090093659/dsh-pet) is maintained by ltmroberthk915 under Apache-2.0 with artwork credits preserved. Both plugins share the `pet` slot, so install only one. Use it in a trusted environment.

Use the Desktop installation's exact CLI, rather than an older global dsh:

```powershell
$dsh = "$env:LOCALAPPDATA/Programs/DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd"
& $dsh plugin --profile desktop why dsh-pets-multiworkers
```

For a custom installation, point $dsh to its resources/runtime/cli/bin/dsh.cmd. Do not add resources/runtime/bin to the global PATH. Download `dsh-pets-multiworkers-1.8.1.tgz`, verify SHA256SUMS.txt, then install a named local target, replacing the example path:

```powershell
& $dsh plugin --profile desktop add 'dsh-pets-multiworkers@file:C:/Downloads/dsh-pets-multiworkers-1.8.1.tgz'
```

Users need not pack the repository or install pnpm. Use web for a web host. First-time bundle additions can hot-load. Fully quit and reopen DSH for a loaded-version replacement, restart-required receipt or stale client UI; successful hot-loading does not itself need a restart. Native companions use the existing Desktop runtime without patching app.asar or installing another Node/Electron/PowerShell runtime.

## Rename migration

Version 1.5.0 renames `dsh-pet-copilot` to `dsh-pets-multiworkers`. Back up DSH, remove the old `dsh-pet-copilot` bundle (and any older `@ltmroberthk915/dsh-pet` / `@linxin666/dsh-pet` row) from the selected profile, then install the new name. Run the launcher from the Release's `dsh-pet-profile-migration-1.5.0.zip` or the installed scripts directory. DSH matches overrides by both row ID and package name, so keeping only `id: pet` does not preserve settings saved under the old name.

The tool validates real Host composition, backs up the patch, and changes only matching name scalars in one profile. Config, disabled state, comments and other plugins survive. The shared home patch is never rewritten. Conflicts with newer settings, aliases or concurrent edits stop the operation; a profile that already carries more than one inert legacy pet row is stopped for review instead of producing duplicate matching rows. Care data remains in the original pet.json. See the [migration guide](docs/fresh-install-v1.5.0.md).

## Release age and registry source

Default non-strict pnpm 11.7.0 can install a fresh release and automatically add a version-specific exclusion. Explicit minimumReleaseAge: 1440 without disabling strict behavior rejects immature releases. With minimumReleaseAgeStrict: true, exact pins and npm tarball URLs cannot bypass the threshold. Longer custom waiting periods remain effective. Default-policy success does not prove strict-policy success; not every user must wait 24 hours.

For updates, publish to next, preserve the existing stable latest, wait at least 24 hours, then require a strict registry-install receipt without exclusions before promoting latest. First publication has a separate initialization path: npm automatically creates latest and rejects removing it; staged publishing initially points it at an empty 0.0.0-stage package. After official-registry fresh installation and identical-version reinstallation pass, initialize latest to the first real release while retaining next. The initialization command rejects packages with any earlier real published version. Consumer global policies are never modified.

Identical-version reinstalls have a separate lockfile check. With real pnpm 11.7.0 and an isolated registry, upgrading 1.3.2 to 1.3.3 succeeds, but immediately adding 1.3.3 again fails with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` despite both version exclusions. The installed version and bundle selection survive. Do not delete user lockfiles or disable global policies to mask the failure; verify fresh installs, upgrades and reinstalls separately.

The bundled pnpm 11.7.0 evaluator uses the first matching package rule. Two separate exclusions for the same package can therefore ignore the later version. If both exact versions have already been approved, consolidate those existing entries into one exact-version union, for example `dsh-pet-copilot@1.3.2 || 1.3.3` for the previous package (use the new package name for new versions), preserving unrelated rules. The equivalent CU reproduction passed after this change without adding an allowed version. Pet 1.3.3 fresh installation and immediate reinstallation with a single exclusion both pass; this does not establish a pass for every earlier upgrade history.

Maintainers run `node scripts/release-channel.mjs check 1.5.0`. Checks accept DSH_PET_REGISTRY, such as https://registry.npmmirror.com, and report registry and authoritative. Network errors identify the queried source instead of claiming the package is unpublished. Promotion ignores mirrors and rechecks identity, time and tags against official npm.

## Development

Use pnpm 11.7.0: `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then `node scripts/build-desktop-manifest.mjs` and `node scripts/package-companions.mjs`.

Archives omit development source, tests and consumer lifecycle scripts, and are reopened to validate all served assets and JavaScript entries. Migration tests use actual loadProfileDirectory and composeEntries; release-age tests isolate profiles, caches and stores and use the official manager and market bridge. Fixture-registry, public-registry and catalog results are distinct. See the [Windows guide](docs/install-desktop-windows.md).
