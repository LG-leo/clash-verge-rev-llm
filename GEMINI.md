Follow the instructions in AGENTS.md at the repository root.

The map below is a mirror of the authoritative `## Repository map` in
AGENTS.md; update both when the layout changes.

## Repository map

Clash Verge Rev is a Mihomo (Clash Meta) desktop GUI built on Tauri 2 (Rust
backend) and React/TypeScript (Vite frontend). Each part below has one owner;
this map is the authoritative index of what lives where.

### Top level

| Path | Role |
| --- | --- |
| `Cargo.toml` | Cargo workspace root declaring the members under `crates/` and `src-tauri/` |
| `src-tauri/` | Desktop application crate: commands, app state, Core lifecycle, OS integration |
| `crates/` | Framework-independent domain crates (see below) |
| `src/` | Frontend React application |
| `scripts/` | Node tooling: build, checks, CI, contract generation, i18n, release |
| `scripts-workflow/` | Entry point used by rerun tooling to load the current dev-branch release script |
| `makefiles/`, `Makefile.toml` | cargo-make tasks for Rust, crates, frontend and hooks |
| `docs/` | Localized READMEs, i18n contributing guide, changelog history, preview images |
| `template/` | Changelog entry template |
| `.github/` | CI workflows, issue/PR templates, agentic workflow Markdown plus compiled `.lock.yml` |
| `.githooks/` | pre-commit and pre-push hooks dispatching to `scripts/checks` |
| `.devcontainer/` | Development container definition and post-create setup |
| Tooling configs | `vite.config.mts`, `vitest.config.mts`, `tsconfig.json`, `eslint.config.ts`, `biome.json`, `knip.json`, `rustfmt.toml`, `.clippy.toml`, `deny.toml`, `.cargo/config.toml` |

### Domain crates (`crates/`)

Only `clash-verge-logging` may be depended on by other crates; see
[crate ownership](crates/AGENTS.md). Each crate declares its platform class in
`[package.metadata.cvr]`.

| Crate | Responsibility |
| --- | --- |
| `clash-verge-backup-archive` | Writes backup archives (`BackupWriter`) over any `Write + Seek` sink |
| `clash-verge-config-render` | Renders a profile into the final Mihomo config: field merge, `SeqMap` ordering, `mihomo_yaml`, profile script hook, TUN sanitization, result log |
| `clash-verge-dns-policy` | Decides when a DNS override still needs confirmation and owns the policy state |
| `clash-verge-draft` | Generic editable draft with layers, conflict/busy guards and transactions |
| `clash-verge-i18n` | Backend locale detection and translation lookup |
| `clash-verge-limiter` | Rate limiter with an injectable clock |
| `clash-verge-logging` | Shared logger, ring buffer, log types and config |
| `clash-verge-media-unlock` | Per-service media unlock probes (Netflix, Disney+, YouTube, Bilibili, Prime Video, Spotify, TikTok, ChatGPT, Claude, Gemini, Bahamut, Muse) |
| `clash-verge-network` | HTTP client and root-cert TLS configuration |
| `clash-verge-profile` | Profile model and plans: items/options, proxy chains, subscription schedule, selected-node reconciliation, delete and preview plans |
| `clash-verge-profile-script` | Validates and executes profile scripts, returning script logs |
| `clash-verge-proxy-view` | Builds the proxy group/node/provider view model, delay history and tray group order |
| `clash-verge-runtime-bundle` | Plans and collects runtime assets (Core, geo data, providers) and resolves provider path conflicts |
| `clash-verge-signal` | Linux-only SIGTERM/SIGINT/SIGHUP bridge to the app quit flow |
| `clash-verge-subscription` | Subscription URL/link parsing, decoding, usage and secret masking |
| `clash-verge-task` | Coalescing jobs, scheduled/watch tasks, countdown and retry primitives |
| `tauri-plugin-clash-verge-sysinfo` | Tauri plugin for system info, uptime, admin check, network interfaces and diagnostics |

### Desktop backend (`src-tauri/`)

| Module | Responsibility |
| --- | --- |
| `src/lib.rs`, `src/main.rs` | Module wiring and app bootstrap |
| `src/ipc.rs` | `tauri-specta` builder registering commands and platform types; source of the generated frontend contracts |
| `src/cmd/` | IPC commands grouped by domain: app, backup, clash, lightweight, listener, media unlock checker, network, profile, proxy, runtime, save_profile, service, system, uwp, validate, verge, webdav |
| `src/config/` | Persisted configuration models and storage: Clash/Verge config, profiles, DNS, ports, snapshots, Tailscale, encryption |
| `src/core/` | App runtime and OS integration: `manager` (config/lifecycle/state), `runstate` (env/health/owner/probe), `tray`, `notify`, service, sysopt, autostart, hotkey, timer, updater, backup, lightweight mode, listener, network_watch, proxy_control, win_uwp, logger, validate |
| `src/enhance/` | Verge patch layer applied on top of rendered profiles (chain, proxy chain, Tailscale) |
| `src/feat/` | Application use cases per domain, including the effects layer and executor |
| `src/process/` | Async handler for the spawned Core process |
| `src/utils/` | Directories, ports, network, embedded server, single-instance, startup, tray speed, window manager and platform helpers |
| `capabilities/`, `tauri.*.conf.json` | Tauri permissions and per-platform window/bundle configuration |
| `packages/` | Packaging assets: Linux desktop entry and scripts, macOS entitlements/plist, Windows NSIS installer |
| `examples/frontend-contract.rs` | Example verifying the backend/frontend contract |
| `icons/`, `images/`, `assets/` | App icons, images and bundled fonts |

### Frontend (`src/`)

| Path | Responsibility |
| --- | --- |
| `main.tsx`, `index.html` | React entry point |
| `pages/` | Route-level pages: home, proxies, profiles, connections, rules, logs, settings, unlock; `_layout`, `_routers`, `_navigation`, `_theme` |
| `components/` | UI grouped by feature: `base`, `home`, `proxy`, `profile`, `connection`, `rule`, `log`, `setting`, `layout`, `shared`, `test` |
| `services/` | Command invocation and transport: `api`, `bindings`, `cmds`, `contract`, `bus`, `mutate`, `notice-*`, `profiles`, `query-client`, `tailscale`, update and i18n wrappers |
| `store/` | Shared event/snapshot reducers and store context |
| `hooks/` | Page and domain hooks (clash mode, connection, traffic, profiles, proxy selection, update, window, i18n) |
| `providers/` | App data and window providers |
| `locales/` | Translation catalogs for all shipped languages |
| `types/generated/` | Generator-owned i18n key/resource types; `types/` also holds contract and Monaco types |
| `utils/`, `assets/`, `polyfills/` | Helpers, fonts/images/styles and legacy browser polyfills |

### Scripts and automation (`scripts/`)

| Path | Responsibility |
| --- | --- |
| `build/` | Prebuild preparation and service release build |
| `checks/` | Deterministic validation planning and execution: `architecture`, `frontend`, `hooks`, `rust`, `run.mjs` entry |
| `ci/` | Renovate assist and Mihomo version sync |
| `contract/` | Shared IPC contract input list and generator |
| `i18n/` | Locale cleanup/alignment and generated i18n type generation |
| `lib/` | Cross-domain helpers |
| `macos/` | DNS set/unset helper scripts |
| `perf/` | Product measurement adapter with its own guide and build isolation |
| `release/` | Release, version, changelog, updater, platform grouping, Telegram and update-log tooling |

### CI and agentic workflows (`.github/`)

- `.github/workflows/*.yml` — build, lint, tests, clippy, rustfmt, cargo audit,
  contract parity, docs consistency, backend guardrails, release, updater,
  Telegram notify and Renovate automation.
- `.github/workflows/*.md` with `.lock.yml` — agentic workflow sources and their
  compiled forms; edit the Markdown, then run `gh aw compile`.
- `.github/skills/`, `.github/copilot-instructions.md` — agent guidance for this
  repository; see [GitHub guidelines](.github/AGENTS.md).
