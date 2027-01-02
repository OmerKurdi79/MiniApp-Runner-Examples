# App Vault

An app manager, RAM viewer, freezer, and safe debloater MiniApp for **MiniApp Runner** — inspired by Hail, Canta, AppOps, and Brevent, powered by native `Installed Apps` + optional Shizuku.

## Features

- **System / Light / Dark Theme:** Choose AMOLED **Dark**, crisp **Light**, or **System** (automatically matches your phone's light/dark schedule).

- **Live RAM & Kernel Breakdown:** Shows real-time total RAM plus per-app **PSS**, **RSS**, **Swap**, and private/shared breakdown (works even for paused background apps, with full `Java` / `Native` / `Graphics` / `Code` split when open).
- **Disable & Suspend Freeze Modes:** Choose between **Disable** (completely hides the app and halts it) or **Suspend** (turns its icon grayscale and silences notifications while keeping it visible).
- **Privacy & Battery Controls:** Per-app toggles for **Background Limit** (`RUN_ANY_IN_BACKGROUND`), **Block Clipboard Read**, **Block Wake Lock**, and **Standby Bucket** (`Active` / `Rare` / `Deep`).
- **UAD Safety Ratings:** One-tap offline download of the open-source **Universal Android Debloater (UAD)** database to label system apps as `Safe`, `Adv`, `Expert`, or `Unsafe` with plain descriptions.
- **Safe System Removal & Restore:** Remove bloatware for your user (`pm uninstall --user 0`) and restore it anytime from the **Removed** filter — with fallback suggestion to **Disable** if Android blocks removal.
- **Whitelist, Custom Tags & Multi-Select:** Pin favorite apps to protect them from **Stop All** and batch freezes, organize apps with custom tags, and export/import preferences to `Data/app-vault/backup.json`.
- **Instant Offline Icon Cache:** Stores 96×96 PNG icons once inside `Data/app-vault/icons/` (with `.nomedia`) so subsequent opens load instantly with zero flicker.
- **Export APK:** Back up any installed app's base APK directly to `Download/AppVault-APKs/`.

## Screenshots

| RAM Home | App Details | All Apps | Frozen & Limited | Settings |
| :---: | :---: | :---: | :---: | :---: |
| ![RAM Home](screenshots/01-ram-home.jpg) | ![App Details](screenshots/02-app-details.jpg) | ![All Apps](screenshots/03-all-apps.jpg) | ![Frozen & Limited](screenshots/04-frozen-and-limited.jpg) | ![Settings](screenshots/05-settings.jpg) |

## How to Install

1. **1-tap `.miniapp` download:** [Download `app-vault.miniapp`](https://github.com/OmerKurdi79/MiniApp-Runner-Examples/releases/download/app-vault-v1.1.0/app-vault.miniapp) — open it with **MiniApp Runner** (or use **Import** inside the app).
2. **Or copy these files into a subfolder on your phone:**
   ```text
   /sdcard/Download/MiniApps/APPs/app-vault/
     ├── index.html
     ├── style.css
     ├── app.js
     ├── miniapp.json
     └── icon.png
   ```
   *(You can skip `README.md` and `screenshots/` — they're just for GitHub.)*
3. Grant **Installed Apps** (for real app names & icons) and **Shizuku** (for RAM stats, freeze/suspend, privacy toggles, and debloating) inside **MiniApp Runner**.
4. *(Optional)* Open **Settings** inside App Vault and tap **Download** under **Debloat Safety List (UAD)** for offline safety labels.
