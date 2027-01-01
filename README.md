# MiniApp Runner Examples

Official standalone MiniApps for [MiniApp Runner](https://github.com/OmerKurdi79/MiniApp-Runner-Release) — hosted in a single repository using GitHub Releases so each MiniApp supports one-tap updates without any backend server.

## Included MiniApps

- **AGY Pocket** (`agy-pocket-v1.0.0`) — Local Antigravity CLI chat UI over Termux Daemon Bridge
- **Calculator** (`calculator-v1.0.0`) — Minimal offline dark calculator
- **Command Deck** (`command-deck-v1.0.0`) — Quick Termux command launcher
- **Gallery** (`gallery-v1.0.0`) — Fast native MediaStore photo/video gallery
- **MX Lite** (`mx-lite-v1.0.0`) — Lightweight video player using inline/fullscreen ExoPlayer
- **Power Log** (`power-log-v1.0.0`) — Battery & app power monitor
- **Quick Notes** (`quick-notes-v1.0.0`) — Minimal offline notes app
- **RAM Pill** (`ram-pill-v1.0.0`) — Compact RAM & system overlay pill

## How to Install

1. Open [Releases](https://github.com/OmerKurdi79/MiniApp-Runner-Examples/releases) and download the `.miniapp` file for the app you want.
2. Open it with **MiniApp Runner** (or import it from the app's import button).
3. Whenever a new release is published for that app, check **Manage Data & Folder → Check for Update** (or **Settings → MiniApp Updates**).

## Multi-App Single-Repo Pattern

Want to host multiple MiniApps in one GitHub repository too? Add these optional fields to each MiniApp's `miniapp.json`:

```json
{
  "name": "RAM Pill",
  "version": "1.0.0",
  "repo": "owner/repo",
  "tagPrefix": "ram-pill-v",
  "asset": "ram-pill.miniapp"
}
```

Publish each update as a GitHub Release tagged `<tagPrefix><version>` (for example `ram-pill-v1.0.1`) with `<asset>` attached. Single-app repos can omit `tagPrefix` and `asset`.
