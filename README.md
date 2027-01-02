# MiniApp Runner Examples

Standalone MiniApps for [MiniApp Runner](https://github.com/OmerKurdi79/MiniApp-Runner-Release) — ready to install in one tap and update directly from GitHub Releases.

## Included MiniApps

- **AGY Pocket** (`agy-pocket-v1.1.0`) — Mobile UI for Antigravity CLI over Termux Daemon Bridge
- **App Vault** (`app-vault-v1.0.0`) — Shizuku RAM manager, freezer (Disable/Suspend), privacy toggles, and safe UAD debloater
- **Calculator** (`calculator-v1.0.0`) — Minimal offline dark calculator
- **Command Deck** (`command-deck-v1.0.0`) — Quick Termux & Shizuku command deck
- **Gallery** (`gallery-v1.0.0`) — Fast native MediaStore photo/video gallery
- **MX Lite** (`mx-lite-v1.0.0`) — Lightweight video & audio player (ExoPlayer + FFmpeg)
- **Power Log** (`power-log-v1.0.0`) — Battery & screen-off drain tracker
- **Quick Notes** (`quick-notes-v1.0.0`) — Minimal offline notes app
- **RAM Pill** (`ram-pill-v1.0.0`) — Compact floating RAM & system monitor

## Install Any App

1. Open [Releases](https://github.com/OmerKurdi79/MiniApp-Runner-Examples/releases) and tap a `.miniapp` file to download it.
2. Open it with **MiniApp Runner** (or use **Import** inside the app).
3. To update later: **Manage Data & Folder → Check for Update**.

## Want to Share Your Own MiniApp?

It only takes 3 quick steps — no server needed:

1. **Export** your MiniApp from MiniApp Runner (gives you one `.miniapp` file).
2. Upload it as a **Release** on your own GitHub repo (tag it like `v1.0.0`).
3. Post the link in the **Showcase** tab in MiniApp Runner Discussions.

Want one-tap updates too? Just ask your AI assistant: *"Add `version` and `repo` to my `miniapp.json` for GitHub Releases updates."*

<details>
<summary><b>Example <code>miniapp.json</code> (optional, for developers)</b></summary>

```json
{
  "name": "My App",
  "version": "1.0.0",
  "repo": "your-name/your-repo"
}
```

Hosting multiple MiniApps in **one** repo (like this one)? Add `"tagPrefix": "my-app-v"` and `"asset": "my-app.miniapp"`, and tag releases like `my-app-v1.0.1`.

</details>
