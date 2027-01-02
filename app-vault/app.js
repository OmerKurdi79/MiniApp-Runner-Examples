(() => {
  "use strict";

  const bridge = window.Android || window.MiniApp || null;
  const CACHE_KEY = "app_vault_cache_v1";
  const PREFS_KEY = "app_vault_prefs_v1";
  const ICON_SIZE = 96;
  const ICON_FETCH_CONCURRENCY = 6;
  const SHIZUKU_RETRY_DELAYS = [250, 500, 900, 1500, 2500];
  const PRESET_TAGS = ["Social", "Games", "Shopping", "Work", "Media"];
  const UAD_LIST_URL = "https://raw.githubusercontent.com/Universal-Debloater-Alliance/universal-android-debloater-next-generation/main/resources/assets/uad_lists.json";

  const PROTECTED_PKGS = new Set([
    "android",
    "com.android.systemui",
    "com.android.settings",
    "com.android.phone",
    "com.android.shell",
    "com.android.providers.settings",
    "com.android.providers.contacts",
    "com.android.providers.media",
    "com.android.packageinstaller",
    "com.google.android.packageinstaller",
    "com.google.android.gms",
    "com.google.android.gsf",
    "com.android.vending",
    "com.android.inputmethod.latin",
    "com.google.android.inputmethod.latin",
    "moe.shizuku.privileged.api",
    "rikka.shizuku",
    "com.omerkurdi.miniapprunner",
    "com.omer.miniapprunner",
    "com.termux",
  ]);

  const KNOWN_LABELS = {
    "com.whatsapp": "WhatsApp",
    "com.whatsapp.w4b": "WhatsApp Business",
    "org.telegram.messenger": "Telegram",
    "com.instagram.android": "Instagram",
    "com.facebook.katana": "Facebook",
    "com.facebook.orca": "Messenger",
    "com.zhiliaoapp.musically": "TikTok",
    "com.ss.android.ugc.trill": "TikTok",
    "com.snapchat.android": "Snapchat",
    "com.twitter.android": "X (Twitter)",
    "com.google.android.youtube": "YouTube",
    "com.google.android.apps.youtube.music": "YouTube Music",
    "com.android.chrome": "Chrome",
    "com.google.android.gm": "Gmail",
    "com.google.android.apps.maps": "Google Maps",
    "com.google.android.apps.photos": "Google Photos",
    "com.google.android.apps.docs": "Google Drive",
    "com.google.android.gms": "Google Play Services",
    "com.android.vending": "Play Store",
    "com.google.android.inputmethod.latin": "Gboard",
    "com.spotify.music": "Spotify",
    "com.netflix.mediaclient": "Netflix",
    "com.discord": "Discord",
    "com.reddit.frontpage": "Reddit",
    "com.termux": "Termux",
    "moe.shizuku.privileged.api": "Shizuku",
    "com.omerkurdi.miniapprunner": "MiniApp Runner",
    "com.omer.miniapprunner": "MiniApp Runner",
    "com.android.systemui": "System UI",
    "com.android.settings": "Settings",
    "com.openai.chatgpt": "ChatGPT",
    "com.anthropic.claude": "Claude",
    "com.google.android.apps.bard": "Gemini",
    "org.mozilla.firefox": "Firefox",
    "com.brave.browser": "Brave",
    "com.viber.voip": "Viber",
    "com.alibaba.aliexpresshd": "AliExpress",
    "com.ubercab": "Uber",
  };

  const AVATAR_PALETTE = [
    ["#18293d", "#6eb5ff"],
    ["#142b29", "#5fe3c3"],
    ["#291f38", "#c4b5fd"],
    ["#312415", "#fbbf24"],
    ["#311a20", "#fb7185"],
    ["#19281d", "#6fcf97"],
  ];

  const AVATAR_PALETTE_LIGHT = [
    ["#dbeafe", "#1d4ed8"],
    ["#ccfbf1", "#0f766e"],
    ["#ede9fe", "#6d28d9"],
    ["#fef3c7", "#b45309"],
    ["#ffe4e6", "#be123c"],
    ["#dcfce7", "#15803d"],
  ];

  const state = {
    tab: "ram", // "ram" | "apps" | "frozen"
    filter: "all", // "all" | "user" | "system" | "running" | "frozen" | "limited" | "pinned" | "removed"
    frozenFilter: "all", // "all" | "disabled" | "suspended" | "limited"
    tagFilter: "",
    sort: "ram", // "ram" | "size" | "cache" | "name"
    search: "",
    showSysProcs: false,
    selectMode: false,
    selectedPkgs: new Set(),
    loading: false,
    shizukuReady: false,
    shizukuAvailable: false,
    shizukuProbing: true,
    shizukuRunnerDenied: false,
    shizukuRetryTimer: 0,
    shizukuRetryIndex: 0,
    nativeAppsReady: false,
    nativeAppsMap: new Map(),
    apps: [],
    appMap: new Map(),
    mem: { totalBytes: 0, usedBytes: 0, availBytes: 0, pct: 0, appsPssBytes: 0 },
    lastScanAt: 0,
    activeDetailPkg: null,
    activeBgLimited: false,
    activeClipBlocked: false,
    activeWakeBlocked: false,
    activeStandbyBucket: "active",
    uadMap: null, // pkg -> { list, description, removal }
    uadCount: 0,
    snackTimer: 0,
    snackRimAnim: 0,
    confirmCallback: null,
    // Persistent user prefs (compact)
    theme: "dark", // "system" | "light" | "dark"
    freezeMode: "disable", // "disable" | "suspend"
    pinnedPkgs: new Set(),
    tagsByPkg: {}, // pkg -> string[]
    // Direct disk PNG icon cache under Data/app-vault/icons/
    dataDir: "",
    iconDir: "",
    iconIndexPath: "",
    diskIcons: {},
    diskIndexSaveTimer: 0,
    iconUrls: new Map(),
    iconFallbackUrls: new Map(),
    iconFetching: new Set(),
    iconSyncGen: 0,
    canWriteDiskIcons: false,
    nomediaEnsured: false,
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    topbar: $("topbar"),
    topbarSub: $("topbarSub"),
    shizukuDot: $("shizukuDot"),
    btnSelectMode: $("btnSelectMode"),
    btnSearchToggle: $("btnSearchToggle"),
    btnRefresh: $("btnRefresh"),
    btnSettings: $("btnSettings"),
    searchBar: $("searchBar"),
    btnSearchBack: $("btnSearchBack"),
    searchInput: $("searchInput"),
    btnSearchClear: $("btnSearchClear"),
    topProgress: $("topProgress"),
    shizukuBanner: $("shizukuBanner"),
    bannerTitle: $("bannerTitle"),
    bannerBody: $("bannerBody"),
    btnShizukuConnect: $("btnShizukuConnect"),
    heroPct: $("heroPct"),
    heroUsed: $("heroUsed"),
    heroFree: $("heroFree"),
    segApps: $("segApps"),
    segSys: $("segSys"),
    statRunning: $("statRunning"),
    statFrozen: $("statFrozen"),
    statStorage: $("statStorage"),
    controlsSection: $("controlsSection"),
    filterStrip: $("filterStrip"),
    chipUadSafe: $("chipUadSafe"),
    tagFilterStrip: $("tagFilterStrip"),
    sortRow: $("sortRow"),
    listCount: $("listCount"),
    frozenHead: $("frozenHead"),
    frozenSub: $("frozenSub"),
    frozenFilterStrip: $("frozenFilterStrip"),
    btnUnfreezeAll: $("btnUnfreezeAll"),
    ramHead: $("ramHead"),
    lastScanText: $("lastScanText"),
    btnStopAllBg: $("btnStopAllBg"),
    btnToggleSysProcs: $("btnToggleSysProcs"),
    appList: $("appList"),
    emptyState: $("emptyState"),
    emptyTitle: $("emptyTitle"),
    emptyBody: $("emptyBody"),
    batchBar: $("batchBar"),
    batchCount: $("batchCount"),
    btnBatchSelectAll: $("btnBatchSelectAll"),
    btnBatchCancel: $("btnBatchCancel"),
    btnBatchStop: $("btnBatchStop"),
    btnBatchFreeze: $("btnBatchFreeze"),
    capsuleDock: $("capsuleDock"),
    dockPill: $("dockPill"),
    dockTooltip: $("dockTooltip"),
    snackbar: $("snackbar"),
    snackRim: $("snackRim"),
    snackText: $("snackText"),
    snackAction: $("snackAction"),
    detailBackdrop: $("detailBackdrop"),
    dAvatar: $("dAvatar"),
    dName: $("dName"),
    dBadge: $("dBadge"),
    dPkgBtn: $("dPkgBtn"),
    dPkg: $("dPkg"),
    dBtnPin: $("dBtnPin"),
    dClose: $("dClose"),
    dRam: $("dRam"),
    dTotal: $("dTotal"),
    dApk: $("dApk"),
    dData: $("dData"),
    dProtectedNote: $("dProtectedNote"),
    dUadCard: $("dUadCard"),
    dUadBadge: $("dUadBadge"),
    dUadList: $("dUadList"),
    dUadDesc: $("dUadDesc"),
    dMemWrap: $("dMemWrap"),
    dMemToggle: $("dMemToggle"),
    dMemBody: $("dMemBody"),
    dOpsGroup: $("dOpsGroup"),
    dBgSub: $("dBgSub"),
    dBgSwitch: $("dBgSwitch"),
    dClipSwitch: $("dClipSwitch"),
    dWakeSwitch: $("dWakeSwitch"),
    dStandbySeg: $("dStandbySeg"),
    dTagsSection: $("dTagsSection"),
    dTagRow: $("dTagRow"),
    dProcSection: $("dProcSection"),
    dProcList: $("dProcList"),
    dBtnStop: $("dBtnStop"),
    dBtnFreeze: $("dBtnFreeze"),
    dBtnAltFreeze: $("dBtnAltFreeze"),
    dSecondaryRow: $("dSecondaryRow"),
    dBtnLaunch: $("dBtnLaunch"),
    dBtnSysInfo: $("dBtnSysInfo"),
    dBtnCache: $("dBtnCache"),
    dBtnExportApk: $("dBtnExportApk"),
    dBtnUninstall: $("dBtnUninstall"),
    settingsBackdrop: $("settingsBackdrop"),
    sClose: $("sClose"),
    themeModeSeg: $("themeModeSeg"),
    themeModeHint: $("themeModeHint"),
    freezeModeSeg: $("freezeModeSeg"),
    freezeModeHint: $("freezeModeHint"),
    sBtnExport: $("sBtnExport"),
    sBtnImport: $("sBtnImport"),
    backupHint: $("backupHint"),
    sIconCount: $("sIconCount"),
    sBtnRebuildIcons: $("sBtnRebuildIcons"),
    sUadStatus: $("sUadStatus"),
    sBtnLoadUad: $("sBtnLoadUad"),
    confirmBackdrop: $("confirmBackdrop"),
    confirmTitle: $("confirmTitle"),
    confirmBody: $("confirmBody"),
    confirmCancel: $("confirmCancel"),
    confirmOk: $("confirmOk"),
  };

  function safeParse(raw, fallback = null) {
    if (raw == null) return fallback;
    if (typeof raw === "object") return raw;
    try { return JSON.parse(String(raw)); } catch { return fallback; }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function fmtBytes(bytes) {
    const b = Number(bytes || 0);
    if (!b || b <= 0) return "0 MB";
    if (b >= 1024 * 1024 * 1024) return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (b >= 1024 * 1024) {
      const mb = b / (1024 * 1024);
      return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(b / 1024))} KB`;
  }

  function fmtRamKb(kb) {
    const n = Number(kb || 0);
    if (!n || n <= 0) return "0 MB";
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} GB`;
    const mb = n / 1024;
    return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
  }

  function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function avatarColors(pkg) {
    const pal = document.documentElement.dataset.theme === "light" ? AVATAR_PALETTE_LIGHT : AVATAR_PALETTE;
    return pal[hashStr(pkg) % pal.length];
  }

  function prettyName(pkg) {
    if (KNOWN_LABELS[pkg]) return KNOWN_LABELS[pkg];
    const parts = String(pkg || "").split(".").filter(Boolean);
    const skip = new Set(["com", "org", "net", "io", "app", "apps", "android", "google", "mobile", "client", "free", "pro", "plus", "official", "release", "beta", "hd", "lite"]);
    let candidate = parts[parts.length - 1] || pkg;
    for (let i = parts.length - 1; i >= 0; i--) {
      if (!skip.has(parts[i].toLowerCase()) && parts[i].length > 1) {
        candidate = parts[i];
        break;
      }
    }
    return candidate
      .replace(/[_-]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim() || pkg;
  }

  function isProtectedPkg(pkg) {
    if (PROTECTED_PKGS.has(pkg)) return true;
    if (pkg.startsWith("com.android.providers.")) return true;
    if (pkg.endsWith(".launcher") || pkg.includes(".inputmethod.")) return true;
    return false;
  }

  function isSystemDaemonName(procName) {
    const s = String(procName || "").trim();
    if (!s) return true;
    if (s === "android") return false;
    if (s.includes("/") || s.includes(".so") || s.startsWith("[")) return true;
    return !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(s);
  }

  function shQuote(val) {
    return `'${String(val).replace(/'/g, "'\\''")}'`;
  }

  function getAppTags(pkg) {
    const arr = state.tagsByPkg[pkg];
    return Array.isArray(arr) ? arr : [];
  }

  function getAllUsedTags() {
    const set = new Set();
    Object.values(state.tagsByPkg).forEach((arr) => {
      if (Array.isArray(arr)) arr.forEach((t) => { if (t) set.add(t); });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  // --- Theme (System / Light / Dark) ---
  const themeMediaQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

  function resolveTheme(mode) {
    if (mode === "light") return "light";
    if (mode === "system" && themeMediaQuery && themeMediaQuery.matches) return "light";
    return "dark";
  }

  function applyTheme(mode) {
    const valid = mode === "system" || mode === "light" || mode === "dark" ? mode : "dark";
    state.theme = valid;
    document.documentElement.dataset.theme = resolveTheme(valid);
  }

  if (themeMediaQuery) {
    const onSystemThemeChange = () => {
      if (state.theme === "system") {
        document.documentElement.dataset.theme = resolveTheme("system");
        renderAll();
      }
    };
    if (typeof themeMediaQuery.addEventListener === "function") {
      themeMediaQuery.addEventListener("change", onSystemThemeChange);
    } else if (typeof themeMediaQuery.addListener === "function") {
      themeMediaQuery.addListener(onSystemThemeChange);
    }
  }

  // --- Prefs (Theme, Freeze mode, Pinned/Whitelist, Tags) ---
  function loadPrefs() {
    try {
      const data = safeParse(localStorage.getItem(PREFS_KEY), null);
      if (!data) return;
      if (data.theme === "system" || data.theme === "light" || data.theme === "dark") {
        state.theme = data.theme;
      }
      if (data.freezeMode === "suspend" || data.freezeMode === "disable") {
        state.freezeMode = data.freezeMode;
      }
      if (Array.isArray(data.pinned)) {
        state.pinnedPkgs = new Set(data.pinned.map(String));
      }
      if (data.tags && typeof data.tags === "object") {
        state.tagsByPkg = data.tags;
      }
    } catch {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        theme: state.theme,
        freezeMode: state.freezeMode,
        pinned: Array.from(state.pinnedPkgs),
        tags: state.tagsByPkg,
      }));
    } catch {}
  }

  // --- Persistent Disk PNG Icon Cache (Data/app-vault/icons/) ---
  function initDiskIconCache() {
    if (!bridge || typeof bridge.getDataDir !== "function" || typeof bridge.writeFileBase64 !== "function") {
      state.canWriteDiskIcons = false;
      return;
    }
    try {
      const dataDir = String(bridge.getDataDir() || "").replace(/\/+$/, "");
      if (!dataDir) return;
      state.dataDir = dataDir;
      state.iconDir = `${dataDir}/icons`;
      state.iconIndexPath = `${state.iconDir}/_index.json`;
      state.canWriteDiskIcons = true;

      if (!state.nomediaEnsured && typeof bridge.writeFile === "function") {
        state.nomediaEnsured = true;
        try {
          if (typeof bridge.fileExists !== "function" || !bridge.fileExists(`${state.iconDir}/.nomedia`)) {
            bridge.writeFile(`${state.iconDir}/.nomedia`, "");
          }
        } catch {}
      }

      if (typeof bridge.readFile === "function") {
        const raw = bridge.readFile(state.iconIndexPath);
        const parsed = safeParse(raw, null);
        if (parsed && typeof parsed === "object") {
          state.diskIcons = parsed;
        }
      }
    } catch {
      state.canWriteDiskIcons = false;
    }
  }

  function scheduleSaveDiskIconIndex() {
    if (!state.canWriteDiskIcons || !bridge || typeof bridge.writeFile !== "function") return;
    if (state.diskIndexSaveTimer) return;
    state.diskIndexSaveTimer = setTimeout(() => {
      state.diskIndexSaveTimer = 0;
      try {
        bridge.writeFile(state.iconIndexPath, JSON.stringify(state.diskIcons));
      } catch {}
    }, 350);
  }

  function iconDiskPath(pkg) {
    return `${state.iconDir}/${pkg}.png`;
  }

  function iconFileUrl(pkg, stamp) {
    return `file://${state.iconDir}/${pkg}.png?m=${encodeURIComponent(String(stamp || "0"))}`;
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ""));
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  function captureIconViaCanvas(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => { img.src = ""; reject(new Error("timeout")); }, 8000);
      img.onload = () => {
        clearTimeout(timer);
        try {
          const c = document.createElement("canvas");
          c.width = ICON_SIZE;
          c.height = ICON_SIZE;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, ICON_SIZE, ICON_SIZE);
          const dataUrl = c.toDataURL("image/png");
          if (dataUrl && dataUrl.startsWith("data:image/png;base64,")) resolve(dataUrl);
          else reject(new Error("empty canvas"));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => { clearTimeout(timer); reject(new Error("img load failed")); };
      img.src = url;
    });
  }

  async function pruneDiskIcons(validPkgs) {
    if (!state.canWriteDiskIcons || !validPkgs || validPkgs.size === 0) return;
    let changed = false;
    for (const pkg of Object.keys(state.diskIcons)) {
      if (!validPkgs.has(pkg)) {
        delete state.diskIcons[pkg];
        state.iconFallbackUrls.delete(pkg);
        changed = true;
        try {
          if (bridge && typeof bridge.deleteFileAsync === "function") {
            bridge.deleteFileAsync(iconDiskPath(pkg), false);
          }
        } catch {}
      }
    }
    if (changed) scheduleSaveDiskIconIndex();
  }

  function getCachedIconSrc(app) {
    if (!app || app.isDaemon) return "";
    if (state.canWriteDiskIcons && state.diskIcons[app.pkg]) {
      return iconFileUrl(app.pkg, state.diskIcons[app.pkg]);
    }
    const mem = state.iconUrls.get(app.pkg);
    if (mem) return mem;
    const fallback = state.iconFallbackUrls.get(app.pkg);
    if (fallback) return fallback;
    return "";
  }

  function applyAvatarElement(avatarEl, app) {
    if (!avatarEl || !app) return;
    const [bgCol, fgCol] = avatarColors(app.pkg);
    avatarEl.style.background = bgCol;
    avatarEl.style.color = fgCol;
    const letter = (app.name || "?").charAt(0).toUpperCase();
    const iconSrc = getCachedIconSrc(app);

    let letterEl = avatarEl.querySelector(".avatar-letter");
    if (!letterEl) {
      letterEl = document.createElement("span");
      letterEl.className = "avatar-letter";
      avatarEl.textContent = "";
      avatarEl.appendChild(letterEl);
    }
    if (letterEl.textContent !== letter) letterEl.textContent = letter;

    let imgEl = avatarEl.querySelector("img");
    if (iconSrc) {
      if (!imgEl) {
        imgEl = document.createElement("img");
        imgEl.alt = "";
        imgEl.decoding = "async";
        imgEl.onload = () => {
          if (letterEl) letterEl.style.visibility = "hidden";
        };
        imgEl.onerror = () => {
          const failedSrc = imgEl.dataset.src || "";
          imgEl.remove();
          if (letterEl) letterEl.style.visibility = "visible";
          if (failedSrc.startsWith("file://") && state.diskIcons[app.pkg]) {
            delete state.diskIcons[app.pkg];
            scheduleSaveDiskIconIndex();
          }
        };
        avatarEl.appendChild(imgEl);
      }
      if (imgEl.dataset.src !== iconSrc) {
        imgEl.dataset.src = iconSrc;
        imgEl.src = iconSrc;
      }
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        letterEl.style.visibility = "hidden";
      }
    } else {
      if (imgEl) imgEl.remove();
      letterEl.style.visibility = "visible";
    }
  }

  function patchVisibleAvatars(onlyPkg = null) {
    if (onlyPkg) {
      const app = state.appMap.get(onlyPkg);
      if (!app) return;
      const card = el.appList.querySelector(`.app-card[data-pkg="${CSS.escape(onlyPkg)}"] .app-avatar`);
      if (card) applyAvatarElement(card, app);
      if (state.activeDetailPkg === onlyPkg) applyAvatarElement(el.dAvatar, app);
      return;
    }
    const avatars = el.appList.querySelectorAll(".app-card");
    avatars.forEach((card) => {
      const pkg = card.dataset.pkg;
      const app = pkg ? state.appMap.get(pkg) : null;
      if (app) applyAvatarElement(card.querySelector(".app-avatar"), app);
    });
    if (state.activeDetailPkg) {
      const activeApp = state.appMap.get(state.activeDetailPkg);
      if (activeApp) applyAvatarElement(el.dAvatar, activeApp);
    }
  }

  async function saveSingleIconToDisk(job) {
    if (!state.canWriteDiskIcons) return false;
    let dataUrl = "";
    try {
      const resp = await fetch(job.url, { mode: "cors", credentials: "omit" });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob && blob.size > 0) {
          const candidate = await blobToDataUrl(blob);
          if (candidate.startsWith("data:image/")) dataUrl = candidate;
        }
      }
    } catch {}

    if (!dataUrl) {
      try {
        dataUrl = await captureIconViaCanvas(job.url);
      } catch {}
    }

    if (!dataUrl) return false;
    try {
      const ok = Boolean(bridge.writeFileBase64(iconDiskPath(job.pkg), dataUrl));
      if (ok) {
        state.diskIcons[job.pkg] = job.stamp;
        state.iconFallbackUrls.delete(job.pkg);
        scheduleSaveDiskIconIndex();
        return true;
      }
    } catch {}
    return false;
  }

  async function syncIconsForApps(apps, forceAll = false) {
    const gen = ++state.iconSyncGen;
    const queue = [];
    for (const app of apps) {
      if (!app || app.isDaemon || app.removed || !app.iconUrl) continue;
      const stamp = String(app.lastUpdateTime || "0");
      if (!forceAll && state.canWriteDiskIcons && state.diskIcons[app.pkg] === stamp) continue;
      if (!forceAll && !state.canWriteDiskIcons && state.iconUrls.has(app.pkg)) continue;
      if (state.iconFetching.has(app.pkg)) continue;
      queue.push({ pkg: app.pkg, stamp, url: app.iconUrl });
    }
    if (!queue.length) return;

    let idx = 0;
    const worker = async () => {
      while (idx < queue.length && gen === state.iconSyncGen) {
        const job = queue[idx++];
        state.iconFetching.add(job.pkg);
        try {
          if (state.canWriteDiskIcons) {
            const saved = await saveSingleIconToDisk(job);
            if (saved) {
              patchVisibleAvatars(job.pkg);
              continue;
            }
          }
          try {
            const resp = await fetch(job.url);
            if (resp.ok) {
              const blob = await resp.blob();
              if (blob && blob.size > 0) {
                state.iconUrls.set(job.pkg, URL.createObjectURL(blob));
                patchVisibleAvatars(job.pkg);
                continue;
              }
            }
          } catch {}
          if (!state.diskIcons[job.pkg] && !state.iconUrls.has(job.pkg)) {
            state.iconFallbackUrls.set(job.pkg, job.url);
            patchVisibleAvatars(job.pkg);
          }
        } finally {
          state.iconFetching.delete(job.pkg);
        }
      }
    };

    const workers = [];
    const count = Math.min(ICON_FETCH_CONCURRENCY, queue.length);
    for (let i = 0; i < count; i++) workers.push(worker());
    await Promise.all(workers);
    updateSettingsView();
  }

  async function syncIconsOnly(forceAll = false) {
    const nativeMap = await loadNativeInstalledApps();
    if (!nativeMap || nativeMap.size === 0) return;
    const appsToSync = [];
    nativeMap.forEach((n, pkg) => {
      const existing = state.appMap.get(pkg);
      if (existing) {
        existing.iconUrl = n.iconUrl || existing.iconUrl;
        existing.lastUpdateTime = n.lastUpdateTime || existing.lastUpdateTime;
        appsToSync.push(existing);
      } else {
        appsToSync.push({ pkg, iconUrl: n.iconUrl || "", lastUpdateTime: n.lastUpdateTime || 0, isDaemon: false, removed: false });
      }
    });
    pruneDiskIcons(new Set(nativeMap.keys()));
    await syncIconsForApps(appsToSync, forceAll);
  }

  // --- Cache (compact metadata only) ---
  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const data = safeParse(raw, null);
      if (!data || !Array.isArray(data.apps)) return;
      state.apps = data.apps
        .filter((a) => a && a.p && !isSystemDaemonName(a.p))
        .map((a) => ({
        pkg: a.p,
        name: a.n || prettyName(a.p),
        iconUrl: "",
        lastUpdateTime: Number(a.u || 0),
        versionName: a.v || "",
        isSystem: Boolean(a.s),
        disabled: Boolean(a.f && !a.sp),
        suspended: Boolean(a.sp),
        frozen: Boolean(a.f || a.sp),
        bgLimited: Boolean(a.bg),
        removed: Boolean(a.rm),
        protected: isProtectedPkg(a.p),
        apkBytes: Number(a.a || 0),
        dataBytes: Number(a.d || 0),
        cacheBytes: Number(a.c || 0),
        totalBytes: Number(a.a || 0) + Number(a.d || 0) + Number(a.c || 0),
        ramKb: Number(a.r || 0),
        procs: [],
      }));
      rebuildAppMap();
      state.lastScanAt = Number(data.ts || 0);
    } catch {}
  }

  function saveCache() {
    try {
      const slim = state.apps.filter((a) => !a.isDaemon).slice(0, 520).map((a) => ({
        p: a.pkg,
        n: a.name && a.name !== prettyName(a.pkg) ? String(a.name).slice(0, 48) : "",
        v: a.versionName ? String(a.versionName).slice(0, 20) : "",
        u: Number(a.lastUpdateTime || 0),
        s: a.isSystem ? 1 : 0,
        f: a.disabled ? 1 : 0,
        sp: a.suspended ? 1 : 0,
        bg: a.bgLimited ? 1 : 0,
        rm: a.removed ? 1 : 0,
        a: a.apkBytes || 0,
        d: a.dataBytes || 0,
        c: a.cacheBytes || 0,
        r: a.ramKb || 0,
      }));
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: state.lastScanAt, apps: slim }));
    } catch {}
  }

  // --- Native Installed Apps Bridge (works before & after onPageFinished) ---
  function callNativeInstalledApps(opts) {
    if (bridge && typeof bridge.getInstalledAppsAsync === "function") {
      return bridge.getInstalledAppsAsync(opts);
    }
    if (bridge && typeof bridge.getInstalledApps === "function") {
      return new Promise((resolve, reject) => {
        const cbName = `__av_apps_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        window[cbName] = (res) => {
          try { delete window[cbName]; } catch {}
          resolve(res);
        };
        try {
          bridge.getInstalledApps(JSON.stringify(opts || {}), cbName);
        } catch (err) {
          try { delete window[cbName]; } catch {}
          reject(err);
        }
      });
    }
    return Promise.resolve(null);
  }

  async function loadNativeInstalledApps() {
    if (!bridge || (typeof bridge.getInstalledAppsAsync !== "function" && typeof bridge.getInstalledApps !== "function")) {
      state.nativeAppsReady = false;
      return null;
    }
    try {
      const raw = await callNativeInstalledApps({
        includeSystem: true,
        includeDisabled: true,
        iconSize: ICON_SIZE,
      });
      const parsed = safeParse(raw, null);
      if (Array.isArray(parsed)) {
        const map = new Map();
        for (const item of parsed) {
          if (item && item.packageName) {
            let iconUrl = item.iconUrl || "";
            if (!iconUrl && typeof bridge.getAppIconUrl === "function") {
              try { iconUrl = bridge.getAppIconUrl(item.packageName, ICON_SIZE) || ""; } catch {}
            }
            map.set(item.packageName, {
              label: item.label || prettyName(item.packageName),
              iconUrl,
              lastUpdateTime: Number(item.lastUpdateTime || 0),
              isSystem: Boolean(item.isSystem),
              enabled: item.enabled !== false,
              versionName: item.versionName || "",
              apkSizeBytes: Number(item.apkSizeBytes || 0),
            });
          }
        }
        state.nativeAppsMap = map;
        state.nativeAppsReady = true;
        return map;
      }
      state.nativeAppsReady = false;
      return null;
    } catch {
      state.nativeAppsReady = false;
      return null;
    }
  }

  function rebuildAppMap() {
    state.appMap = new Map();
    for (const a of state.apps) state.appMap.set(a.pkg, a);
  }

  // --- Native RAM + Resilient Shizuku Helpers ---
  function readNativeMemory() {
    if (!bridge || typeof bridge.getMemoryInfo !== "function") return;
    const info = safeParse(bridge.getMemoryInfo(), null);
    if (!info || !info.totalBytes) return;
    state.mem.totalBytes = Number(info.totalBytes);
    state.mem.availBytes = Number(info.availBytes || 0);
    state.mem.usedBytes = Number(info.usedBytes || (info.totalBytes - state.mem.availBytes));
    state.mem.pct = Number(info.pct || Math.round((state.mem.usedBytes / state.mem.totalBytes) * 100));
  }

  function checkShizukuState() {
    if (!bridge) {
      state.shizukuAvailable = false;
      state.shizukuReady = false;
      return false;
    }
    let avail = false;
    let granted = false;
    try {
      if (typeof bridge.isShizukuAvailable === "function") {
        avail = Boolean(bridge.isShizukuAvailable());
      }
      if (avail && typeof bridge.isShizukuPermissionGranted === "function") {
        granted = Boolean(bridge.isShizukuPermissionGranted());
      }
    } catch {}

    if ((!avail || !granted) && typeof bridge.getDeviceInfo === "function") {
      try {
        const info = safeParse(bridge.getDeviceInfo(), null);
        if (info) {
          if (info.shizukuAvailable) avail = true;
          if (info.shizukuPermissionGranted) granted = true;
        }
      } catch {}
    }

    state.shizukuAvailable = avail;
    state.shizukuReady = avail && granted;
    if (state.shizukuReady) {
      state.shizukuProbing = false;
      state.shizukuRunnerDenied = false;
      stopShizukuRetries();
    }
    return state.shizukuReady;
  }

  function stopShizukuRetries() {
    if (state.shizukuRetryTimer) {
      clearTimeout(state.shizukuRetryTimer);
      state.shizukuRetryTimer = 0;
    }
    state.shizukuRetryIndex = 0;
  }

  function scheduleShizukuRetry() {
    if (state.shizukuReady || !bridge) return;
    if (state.shizukuRetryTimer) return;
    if (state.shizukuRetryIndex >= SHIZUKU_RETRY_DELAYS.length) {
      state.shizukuProbing = false;
      updateChromeStatus();
      renderAll();
      return;
    }
    const delay = SHIZUKU_RETRY_DELAYS[state.shizukuRetryIndex++];
    state.shizukuRetryTimer = setTimeout(() => {
      state.shizukuRetryTimer = 0;
      const wasReady = state.shizukuReady;
      const wasAvail = state.shizukuAvailable;
      const ready = checkShizukuState();
      if (ready && !wasReady) {
        updateChromeStatus();
        if (state.apps.length === 0) refreshAll(true);
      } else if (state.shizukuAvailable !== wasAvail) {
        updateChromeStatus();
        scheduleShizukuRetry();
      } else {
        scheduleShizukuRetry();
      }
    }, delay);
  }

  async function requestShizuku() {
    if (!bridge || typeof bridge.requestShizukuPermission !== "function") {
      showSnack("This action requires MiniApp Runner.");
      return;
    }

    el.btnShizukuConnect.disabled = true;
    el.btnShizukuConnect.textContent = "Checking...";

    let ready = checkShizukuState();
    if (!ready && !state.shizukuAvailable) {
      await new Promise((r) => setTimeout(r, 350));
      ready = checkShizukuState();
    }

    if (ready) {
      el.btnShizukuConnect.disabled = false;
      el.btnShizukuConnect.textContent = "Connect";
      updateChromeStatus();
      refreshAll(true);
      return;
    }

    window.__onAppVaultShizuku = (raw) => {
      el.btnShizukuConnect.disabled = false;
      el.btnShizukuConnect.textContent = state.shizukuAvailable ? "Grant Access" : "Retry";
      const res = safeParse(raw, {});
      if (res && res.granted) {
        state.shizukuAvailable = true;
        state.shizukuReady = true;
        state.shizukuProbing = false;
        state.shizukuRunnerDenied = false;
        stopShizukuRetries();
        updateChromeStatus();
        refreshAll(true);
        return;
      }
      if (res && res.permissionDenied) {
        state.shizukuRunnerDenied = true;
        state.shizukuProbing = false;
        updateChromeStatus();
        showSnack(res.error || "Allow Shizuku for App Vault in Runner Settings.");
        return;
      }
      if (checkShizukuState()) {
        updateChromeStatus();
        refreshAll(true);
        return;
      }
      state.shizukuProbing = false;
      updateChromeStatus();
      if (!state.shizukuAvailable) {
        showSnack("Shizuku binder not ready. Ensure Shizuku is running, then tap Retry.");
      } else {
        showSnack(res && res.error ? res.error : "Shizuku permission was not granted.");
      }
    };

    try {
      bridge.requestShizukuPermission("__onAppVaultShizuku");
    } catch {
      el.btnShizukuConnect.disabled = false;
      el.btnShizukuConnect.textContent = "Retry";
      showSnack("Could not reach Shizuku bridge.");
    }
  }

  function invokeShizukuRaw(cmd, timeoutMs) {
    if (bridge && typeof bridge.runShizukuAsync === "function") {
      return bridge.runShizukuAsync(cmd, timeoutMs);
    }
    if (bridge && typeof bridge.runShizuku === "function") {
      return new Promise((resolve, reject) => {
        const cbName = `__av_sz_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        window[cbName] = (res) => {
          try { delete window[cbName]; } catch {}
          resolve(res);
        };
        try {
          if (timeoutMs && Number(timeoutMs) > 0) {
            bridge.runShizuku(cmd, Math.floor(Number(timeoutMs)), cbName);
          } else {
            bridge.runShizuku(cmd, cbName);
          }
        } catch (err) {
          try { delete window[cbName]; } catch {}
          reject(err);
        }
      });
    }
    return Promise.resolve(null);
  }

  async function runShizuku(cmd, timeoutMs = 20000) {
    if (!bridge || (typeof bridge.runShizukuAsync !== "function" && typeof bridge.runShizuku !== "function")) {
      return { success: false, stdout: "", error: "Shizuku bridge unavailable" };
    }
    try {
      const raw = await invokeShizukuRaw(cmd, timeoutMs);
      if (raw == null) return { success: false, stdout: "", error: "Shizuku bridge unavailable" };
      const parsed = safeParse(raw, { success: false, stdout: "", error: "Invalid response" });
      if (parsed && parsed.permissionDenied) {
        state.shizukuRunnerDenied = true;
        state.shizukuReady = false;
        updateChromeStatus();
      }
      return parsed;
    } catch (e) {
      return { success: false, stdout: "", error: String(e.message || e) };
    }
  }

  // --- Parsers ---
  function parsePkgLines(text) {
    const map = new Map();
    const lines = String(text || "").split(/\r?\n/);
    for (const ln of lines) {
      const s = ln.trim();
      if (!s.startsWith("package:")) continue;
      const body = s.slice(8);
      const eq = body.lastIndexOf("=");
      if (eq > 0) {
        const apk = body.slice(0, eq);
        const pkg = body.slice(eq + 1).trim();
        if (pkg) map.set(pkg, apk);
      } else if (body.trim()) {
        map.set(body.trim(), "");
      }
    }
    return map;
  }

  function parseSimpleSet(text) {
    const set = new Set();
    for (const ln of String(text || "").split(/\r?\n/)) {
      const s = ln.trim();
      if (s) set.add(s);
    }
    return set;
  }

  function parseDiskstats(text) {
    const result = new Map();
    const str = String(text || "");
    const grabArr = (label) => {
      const idx = str.indexOf(label);
      if (idx < 0) return null;
      const start = str.indexOf("[", idx);
      const end = str.indexOf("]", start);
      if (start < 0 || end < 0) return null;
      try { return JSON.parse(str.slice(start, end + 1)); } catch { return null; }
    };
    const names = grabArr("Package Names:");
    const appSizes = grabArr("App Sizes:");
    const dataSizes = grabArr("App Data Sizes:");
    const cacheSizes = grabArr("Cache Sizes:");
    if (!Array.isArray(names)) return result;
    for (let i = 0; i < names.length; i++) {
      const pkg = String(names[i] || "").trim();
      if (!pkg) continue;
      result.set(pkg, {
        apkBytes: Number((appSizes && appSizes[i]) || 0),
        dataBytes: Number((dataSizes && dataSizes[i]) || 0),
        cacheBytes: Number((cacheSizes && cacheSizes[i]) || 0),
      });
    }
    return result;
  }

  function parseMeminfo(text) {
    const byPkg = new Map();
    const lines = String(text || "").split(/\r?\n/);
    let inProcSection = false;
    const reProc = /^\s*([\d,]+)\s*K:\s+([^\s(]+)(?:\s*\(([^)]*)\))?/i;

    for (const ln of lines) {
      if (ln.includes("Total PSS by process:")) { inProcSection = true; continue; }
      if (inProcSection && (ln.includes("Total PSS by OOM") || ln.includes("Total PSS by category"))) {
        inProcSection = false;
        continue;
      }
      if (!inProcSection) continue;
      const m = ln.match(reProc);
      if (!m) continue;
      const kb = Number(m[1].replace(/,/g, ""));
      const fullName = m[2].trim();
      const meta = m[3] || "";
      const pidMatch = meta.match(/pid\s+(\d+)/i);
      const pid = pidMatch ? pidMatch[1] : "";
      if (!kb || kb <= 0) continue;
      const parentPkg = fullName.includes(":") ? fullName.split(":")[0] : fullName;
      if (!byPkg.has(parentPkg)) byPkg.set(parentPkg, { ramKb: 0, procs: [] });
      const entry = byPkg.get(parentPkg);
      entry.ramKb += kb;
      entry.procs.push({ name: fullName, pid, ramKb: kb });
    }

    if (byPkg.size === 0) {
      for (const ln of lines) {
        const m = ln.trim().match(/^(\d+)\s+(\d+)\s+(\S+)$/);
        if (!m) continue;
        const pid = m[1];
        const kb = Number(m[2]);
        const fullName = m[3];
        if (!kb || kb < 500 || fullName.startsWith("[")) continue;
        const parentPkg = fullName.includes(":") ? fullName.split(":")[0] : fullName;
        if (!byPkg.has(parentPkg)) byPkg.set(parentPkg, { ramKb: 0, procs: [] });
        const entry = byPkg.get(parentPkg);
        entry.ramKb += kb;
        entry.procs.push({ name: fullName, pid, ramKb: kb });
      }
    }

    return byPkg;
  }

  function parseDuLines(text) {
    const map = new Map();
    for (const ln of String(text || "").split(/\r?\n/)) {
      const m = ln.trim().match(/^(\d+)\s+(.+)$/);
      if (m) map.set(m[2].trim(), Number(m[1]) * 1024);
    }
    return map;
  }

  // --- Main Scan ---
  async function refreshAll(includeSizes = true) {
    if (state.loading) return;
    readNativeMemory();
    checkShizukuState();
    updateChromeStatus();

    state.loading = true;
    el.topProgress.classList.remove("hidden");
    el.btnRefresh.classList.add("spinning");
    el.shizukuDot.className = "status-dot busy";
    el.topbarSub.textContent = "Scanning apps & RAM...";

    try {
      const nativeMap = await loadNativeInstalledApps();

      if (!state.shizukuReady) checkShizukuState();

      if (!state.shizukuReady) {
        if (nativeMap && nativeMap.size > 0) {
          const list = [];
          nativeMap.forEach((n, pkg) => {
            const prev = state.appMap.get(pkg);
            const apkBytes = n.apkSizeBytes || (prev ? prev.apkBytes : 0);
            const dataBytes = prev ? prev.dataBytes : 0;
            const cacheBytes = prev ? prev.cacheBytes : 0;
            const disabled = !n.enabled;
            const suspended = prev ? prev.suspended : false;
            list.push({
              pkg,
              name: n.label || prettyName(pkg),
              iconUrl: n.iconUrl || "",
              lastUpdateTime: n.lastUpdateTime || 0,
              versionName: n.versionName || "",
              apkPath: "",
              isSystem: n.isSystem,
              disabled,
              suspended,
              frozen: disabled || suspended,
              bgLimited: prev ? Boolean(prev.bgLimited) : false,
              removed: false,
              protected: isProtectedPkg(pkg),
              apkBytes,
              dataBytes,
              cacheBytes,
              totalBytes: apkBytes + dataBytes + cacheBytes,
              ramKb: prev ? prev.ramKb : 0,
              procs: prev ? prev.procs : [],
            });
          });
          state.apps = list;
          rebuildAppMap();
          state.lastScanAt = Date.now();
          saveCache();
          renderAll();
          pruneDiskIcons(new Set(nativeMap.keys()));
          syncIconsForApps(state.apps);
        } else {
          renderAll();
        }
        scheduleShizukuRetry();
        return;
      }

      const cmdParts = [
        "echo __USER__",
        "pm list packages -f -3",
        "echo __SYS__",
        "pm list packages -f -s",
        "echo __SYSU__",
        "pm list packages -s -u",
        "echo __DIS__",
        "pm list packages -d",
        "echo __SUSP__",
        "dumpsys package packages 2>/dev/null | awk '/^  Package \\[/{sub(/.*\\[/,\"\"); sub(/\\].*/,\"\"); p=$0} /suspended=true/{print p}'",
        "echo __BGLIM__",
        "appops query-op RUN_ANY_IN_BACKGROUND ignore 2>/dev/null",
        "echo __MEM__",
        "dumpsys meminfo 2>/dev/null | grep -E 'Total PSS by process:|Total PSS by OOM|Total PSS by category:|^[[:space:]]*[0-9,]+K: |Total RAM:|Free RAM:|Used RAM:'",
        "echo __PS__",
        "ps -A -o PID,RSS,NAME 2>/dev/null | tail -n +2",
      ];
      if (includeSizes) {
        cmdParts.push("echo __DISK__", "dumpsys diskstats 2>/dev/null");
      }

      const res = await runShizuku(cmdParts.join("; "), 28000);
      if (!res.success && !res.stdout) {
        showSnack(res.error || "Failed reading data from Shizuku.");
        return;
      }

      const out = String(res.stdout || "");
      const section = (startTag, endTag) => {
        const s = out.indexOf(startTag);
        if (s < 0) return "";
        const from = s + startTag.length;
        const e = endTag ? out.indexOf(endTag, from) : -1;
        return e < 0 ? out.slice(from) : out.slice(from, e);
      };

      const userMap = parsePkgLines(section("__USER__", "__SYS__"));
      const sysMap = parsePkgLines(section("__SYS__", "__SYSU__"));
      const sysAllMap = parsePkgLines(section("__SYSU__", "__DIS__"));
      const disMap = parsePkgLines(section("__DIS__", "__SUSP__"));
      const suspSet = parseSimpleSet(section("__SUSP__", "__BGLIM__"));
      const bgLimSet = parseSimpleSet(section("__BGLIM__", "__MEM__"));
      const memText = section("__MEM__", "__PS__");
      const psText = section("__PS__", includeSizes ? "__DISK__" : null);
      const diskText = includeSizes ? section("__DISK__", null) : "";

      let ramByPkg = parseMeminfo(memText);
      if (ramByPkg.size === 0 && psText) ramByPkg = parseMeminfo(psText);
      const diskMap = includeSizes ? parseDiskstats(diskText) : new Map();

      const nextApps = [];
      const seen = new Set();
      const missingUserDirs = [];

      const upsert = (pkg, apkPath, isSystem, isRemoved = false) => {
        if (!pkg || seen.has(pkg)) return;
        seen.add(pkg);
        const prev = state.appMap.get(pkg);
        const nat = !isRemoved ? (nativeMap ? nativeMap.get(pkg) : state.nativeAppsMap.get(pkg)) : null;
        const disk = diskMap.get(pkg);
        const memEntry = isRemoved ? null : ramByPkg.get(pkg);
        const apkBytes = (disk && disk.apkBytes) ? disk.apkBytes : (nat && nat.apkSizeBytes ? nat.apkSizeBytes : (prev ? prev.apkBytes : 0));
        const dataBytes = disk ? disk.dataBytes : (prev ? prev.dataBytes : 0);
        const cacheBytes = disk ? disk.cacheBytes : (prev ? prev.cacheBytes : 0);
        if (!isSystem && !isRemoved && !apkBytes && apkPath && apkPath.startsWith("/data/app/")) {
          const dir = apkPath.slice(0, apkPath.lastIndexOf("/"));
          if (dir) missingUserDirs.push({ pkg, dir });
        }
        const disabled = !isRemoved && (disMap.has(pkg) || Boolean(nat && !nat.enabled));
        const suspended = !isRemoved && suspSet.has(pkg);
        const bgLimited = !isRemoved && bgLimSet.has(pkg);
        nextApps.push({
          pkg,
          name: (nat && nat.label) ? nat.label : (prev && prev.name ? prev.name : prettyName(pkg)),
          iconUrl: (nat && nat.iconUrl) ? nat.iconUrl : "",
          lastUpdateTime: (nat && nat.lastUpdateTime) ? nat.lastUpdateTime : (prev ? prev.lastUpdateTime || 0 : 0),
          versionName: (nat && nat.versionName) ? nat.versionName : (prev ? prev.versionName || "" : ""),
          apkPath: apkPath || "",
          isSystem: nat ? nat.isSystem : isSystem,
          disabled,
          suspended,
          frozen: disabled || suspended,
          bgLimited,
          removed: isRemoved,
          protected: isProtectedPkg(pkg),
          apkBytes,
          dataBytes,
          cacheBytes,
          totalBytes: apkBytes + dataBytes + cacheBytes,
          ramKb: memEntry ? memEntry.ramKb : 0,
          procs: memEntry ? memEntry.procs.sort((a, b) => b.ramKb - a.ramKb) : [],
        });
      };

      userMap.forEach((apk, pkg) => upsert(pkg, apk, false, false));
      sysMap.forEach((apk, pkg) => upsert(pkg, apk, true, false));
      if (nativeMap) {
        nativeMap.forEach((nat, pkg) => upsert(pkg, "", nat.isSystem, false));
      }
      // System bloatware uninstalled for user 0 (restorable via cmd package install-existing)
      sysAllMap.forEach((_, pkg) => {
        if (!seen.has(pkg)) upsert(pkg, "", true, true);
      });

      ramByPkg.forEach((memEntry, procName) => {
        if (seen.has(procName)) return;
        seen.add(procName);
        nextApps.push({
          pkg: procName,
          name: procName,
          iconUrl: "",
          lastUpdateTime: 0,
          apkPath: "",
          isSystem: true,
          isDaemon: true,
          disabled: false,
          suspended: false,
          frozen: false,
          removed: false,
          protected: true,
          apkBytes: 0,
          dataBytes: 0,
          cacheBytes: 0,
          totalBytes: 0,
          ramKb: memEntry.ramKb,
          procs: memEntry.procs.sort((a, b) => b.ramKb - a.ramKb),
        });
      });

      if (includeSizes && missingUserDirs.length > 0 && missingUserDirs.length <= 160) {
        const quoted = missingUserDirs.map((x) => shQuote(x.dir)).join(" ");
        const duRes = await runShizuku(`du -sk ${quoted} 2>/dev/null`, 15000);
        if (duRes.stdout) {
          const duMap = parseDuLines(duRes.stdout);
          const dirToPkg = new Map(missingUserDirs.map((x) => [x.dir, x.pkg]));
          duMap.forEach((bytes, dir) => {
            const pkg = dirToPkg.get(dir);
            const app = pkg ? nextApps.find((a) => a.pkg === pkg) : null;
            if (app && bytes > 0) {
              app.apkBytes = bytes;
              app.totalBytes = app.apkBytes + app.dataBytes + app.cacheBytes;
            }
          });
        }
      }

      let appsPssBytes = 0;
      for (const a of nextApps) {
        if (!a.isDaemon && !a.removed && a.ramKb > 0) appsPssBytes += a.ramKb * 1024;
      }
      state.mem.appsPssBytes = appsPssBytes;

      state.apps = nextApps;
      rebuildAppMap();
      state.lastScanAt = Date.now();
      saveCache();
      renderAll();

      if (nativeMap && nativeMap.size > 0) {
        pruneDiskIcons(new Set(nativeMap.keys()));
      }
      syncIconsForApps(state.apps);
    } finally {
      state.loading = false;
      el.topProgress.classList.add("hidden");
      el.btnRefresh.classList.remove("spinning");
      updateChromeStatus();
    }
  }

  // --- Actions (Force Stop / Disable / Suspend / Uninstall / Restore / AppOps) ---
  function flashButtonDone(btn, label) {
    if (!btn) return;
    const old = btn.textContent;
    btn.classList.add("btn-done");
    btn.textContent = label;
    setTimeout(() => {
      btn.classList.remove("btn-done");
      btn.textContent = old;
    }, 1100);
  }

  async function forceStopApp(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    if (btn) btn.disabled = true;
    const res = await runShizuku(`am force-stop ${shQuote(pkg)}`, 10000);
    if (btn) btn.disabled = false;
    if (res.success) {
      const app = state.appMap.get(pkg);
      const label = app ? app.name : prettyName(pkg);
      const freed = app ? app.ramKb : 0;
      if (app) { app.ramKb = 0; app.procs = []; }
      flashButtonDone(btn, "Stopped ✓");
      showSnack(freed > 0 ? `${label} stopped (${fmtRamKb(freed)} freed)` : `${label} stopped.`);
      readNativeMemory();
      saveCache();
      renderAll();
      if (state.activeDetailPkg === pkg) openDetail(pkg);
    } else {
      showSnack(res.error || "Could not force-stop app.");
    }
  }

  async function setAppFreezeMode(pkg, mode, btn, skipConfirm = false) {
    // mode: "disable" | "suspend" | "unfreeze"
    if (!state.shizukuReady) { requestShizuku(); return; }
    const app = state.appMap.get(pkg);
    const label = app ? app.name : prettyName(pkg);
    if (mode !== "unfreeze" && app && app.protected) {
      showSnack("This app is protected for safety.");
      return;
    }
    if (mode !== "unfreeze" && app && app.isSystem && !skipConfirm) {
      openConfirm(
        `${mode === "suspend" ? "Suspend" : "Disable"} system app?`,
        `“${label}” is a system app. Are you sure you want to ${mode === "suspend" ? "suspend" : "disable"} it?`,
        () => setAppFreezeMode(pkg, mode, btn, true)
      );
      return;
    }

    if (btn) btn.disabled = true;
    let cmd = "";
    if (mode === "disable") {
      cmd = `pm disable-user --user 0 ${shQuote(pkg)} && am force-stop ${shQuote(pkg)}`;
    } else if (mode === "suspend") {
      cmd = `pm suspend --user 0 ${shQuote(pkg)} && am force-stop ${shQuote(pkg)}`;
    } else {
      const parts = [];
      if (!app || app.disabled) parts.push(`pm enable --user 0 ${shQuote(pkg)}`);
      if (!app || app.suspended) parts.push(`pm unsuspend --user 0 ${shQuote(pkg)}`);
      cmd = parts.join(" && ") || `pm enable --user 0 ${shQuote(pkg)}; pm unsuspend --user 0 ${shQuote(pkg)}`;
    }

    const res = await runShizuku(cmd, 12000);
    if (btn) btn.disabled = false;
    if (res.success) {
      const prevMode = app && app.suspended && !app.disabled ? "suspend" : "disable";
      if (app) {
        if (mode === "disable") {
          app.disabled = true;
          app.frozen = true;
          app.ramKb = 0;
          app.procs = [];
        } else if (mode === "suspend") {
          app.suspended = true;
          app.frozen = true;
          app.ramKb = 0;
          app.procs = [];
        } else {
          app.disabled = false;
          app.suspended = false;
          app.frozen = false;
        }
      }
      flashButtonDone(btn, mode === "unfreeze" ? "Active ✓" : mode === "suspend" ? "Suspended ✓" : "Disabled ✓");
      readNativeMemory();
      saveCache();
      renderAll();
      if (state.activeDetailPkg === pkg) openDetail(pkg);
      if (mode === "unfreeze") {
        showSnack(`${label} enabled`);
      } else {
        showSnack(
          mode === "suspend" ? `${label} suspended` : `${label} disabled`,
          "Undo",
          () => setAppFreezeMode(pkg, "unfreeze", null, true)
        );
      }
    } else {
      showSnack(res.error || res.stderr || "Action failed.");
    }
  }

  async function uninstallApp(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    const app = state.appMap.get(pkg);
    const label = app ? app.name : prettyName(pkg);
    if (app && app.protected) {
      showSnack("This app is protected and cannot be uninstalled.");
      return;
    }
    const isSys = Boolean(app && app.isSystem);
    openConfirm(
      isSys ? `Remove ${label} for user?` : `Uninstall ${label}?`,
      isSys
        ? "System apps stay on the ROM — this removes it for your user only, and you can restore it anytime from the Removed filter."
        : "This user app and its data will be uninstalled.",
      async () => {
        if (btn) btn.disabled = true;
        const cmd = isSys
          ? `pm uninstall --user 0 ${shQuote(pkg)}`
          : `pm uninstall ${shQuote(pkg)}`;
        const res = await runShizuku(cmd, 15000);
        if (btn) btn.disabled = false;
        if (res.success && !String(res.stdout || "").toLowerCase().includes("failure")) {
          if (isSys && app) {
            app.removed = true;
            app.frozen = false;
            app.disabled = false;
            app.suspended = false;
            app.ramKb = 0;
            app.procs = [];
          } else {
            state.apps = state.apps.filter((a) => a.pkg !== pkg);
            rebuildAppMap();
          }
          saveCache();
          renderAll();
          closeDetail(false);
          showSnack(isSys ? `${label} removed (restorable)` : `${label} uninstalled`);
        } else if (isSys && app && !app.disabled) {
          showSnack(
            "Android blocked removing this system app — disable it instead?",
            "Disable",
            () => setAppFreezeMode(pkg, "disable", null, true),
            5200
          );
        } else {
          showSnack(res.stdout || res.error || "Uninstall failed.");
        }
      }
    );
  }

  async function restoreRemovedApp(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    const app = state.appMap.get(pkg);
    const label = app ? app.name : prettyName(pkg);
    if (btn) btn.disabled = true;
    const res = await runShizuku(`cmd package install-existing ${shQuote(pkg)}`, 15000);
    if (btn) btn.disabled = false;
    if (res.success && !String(res.stdout || "").toLowerCase().includes("failure")) {
      if (app) {
        app.removed = false;
        app.disabled = false;
        app.suspended = false;
        app.frozen = false;
      }
      flashButtonDone(btn, "Restored ✓");
      saveCache();
      renderAll();
      if (state.activeDetailPkg === pkg) openDetail(pkg);
      showSnack(`${label} restored ✓`);
    } else {
      showSnack(res.stdout || res.error || "Could not restore app.");
    }
  }

  function loadUadFromDisk() {
    if (!state.dataDir || !bridge || typeof bridge.readFile !== "function") return;
    try {
      const raw = bridge.readFile(`${state.dataDir}/uad_lists.json`);
      if (!raw || raw.length < 20) return;
      const parsed = safeParse(raw, null);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        state.uadMap = parsed;
        state.uadCount = Object.keys(parsed).length;
        el.chipUadSafe.classList.remove("hidden");
      }
    } catch {}
  }

  async function downloadUadList() {
    const btn = el.sBtnLoadUad;
    btn.disabled = true;
    btn.textContent = "Loading...";
    try {
      let jsonText = "";
      const targetPath = state.dataDir ? `${state.dataDir}/uad_lists.json` : "";
      if (bridge && typeof bridge.fetchAsync === "function" && targetPath) {
        const resRaw = await bridge.fetchAsync(UAD_LIST_URL, { savePath: targetPath, timeoutMs: 20000 });
        const res = safeParse(resRaw, null);
        if (res && res.ok && res.savedPath) {
          jsonText = bridge.readFile(res.savedPath) || "";
        } else if (res && res.ok && res.text) {
          jsonText = String(res.text);
          if (typeof bridge.writeFile === "function") bridge.writeFile(targetPath, jsonText);
        }
      }
      if (!jsonText) {
        const resp = await fetch(UAD_LIST_URL);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        jsonText = await resp.text();
        if (bridge && typeof bridge.writeFile === "function" && targetPath) {
          bridge.writeFile(targetPath, jsonText);
        }
      }
      const parsed = safeParse(jsonText, null);
      if (!parsed || typeof parsed !== "object" || Object.keys(parsed).length < 50) {
        throw new Error("Invalid UAD JSON");
      }
      state.uadMap = parsed;
      state.uadCount = Object.keys(parsed).length;
      el.chipUadSafe.classList.remove("hidden");
      updateSettingsView();
      renderAll();
      showSnack(`UAD list ready (${state.uadCount} entries) ✓`);
    } catch (e) {
      showSnack(`Could not download UAD list: ${String(e.message || e)}`);
    } finally {
      btn.disabled = false;
      btn.textContent = state.uadCount > 0 ? "Update" : "Download";
    }
  }

  function getUadInfo(pkg) {
    if (!state.uadMap || !pkg) return null;
    const entry = state.uadMap[pkg];
    if (!entry || typeof entry !== "object") return null;
    return {
      list: String(entry.list || "UAD"),
      description: String(entry.description || "").trim(),
      removal: String(entry.removal || "").trim(),
    };
  }

  function uadBadgeHtml(pkg) {
    const info = getUadInfo(pkg);
    if (!info || !info.removal) return "";
    const r = info.removal.toLowerCase();
    if (r === "recommended") return `<span class="badge uad-safe">Safe</span>`;
    if (r === "advanced") return `<span class="badge uad-adv">Adv</span>`;
    if (r === "expert") return `<span class="badge uad-exp">Expert</span>`;
    if (r === "unsafe") return `<span class="badge uad-unsafe">Unsafe</span>`;
    return "";
  }

  async function loadBgLimitState(pkg) {
    if (!state.shizukuReady || !pkg) {
      el.dOpsGroup.classList.add("hidden");
      return;
    }
    el.dOpsGroup.classList.remove("hidden");
    el.dBgSub.textContent = "Checking privacy & battery state...";
    const cmd = [
      "echo __BG__",
      `appops get ${shQuote(pkg)} RUN_ANY_IN_BACKGROUND 2>/dev/null`,
      "echo __CLIP__",
      `appops get ${shQuote(pkg)} READ_CLIPBOARD 2>/dev/null`,
      "echo __WAKE__",
      `appops get ${shQuote(pkg)} WAKE_LOCK 2>/dev/null`,
      "echo __BKT__",
      `am get-standby-bucket ${shQuote(pkg)} 2>/dev/null`,
    ].join("; ");
    const res = await runShizuku(cmd, 8000);
    if (state.activeDetailPkg !== pkg) return;
    const out = String(res.stdout || "");
    const sec = (a, b) => {
      const i = out.indexOf(a);
      if (i < 0) return "";
      const from = i + a.length;
      const j = b ? out.indexOf(b, from) : -1;
      return j < 0 ? out.slice(from) : out.slice(from, j);
    };
    const isBlocked = (s) => {
      const t = s.toLowerCase();
      return t.includes("ignore") || t.includes("deny");
    };
    const bg = isBlocked(sec("__BG__", "__CLIP__"));
    const clip = isBlocked(sec("__CLIP__", "__WAKE__"));
    const wake = isBlocked(sec("__WAKE__", "__BKT__"));
    const bktNum = parseInt(sec("__BKT__", null).trim(), 10);
    let bkt = "active";
    if (bktNum >= 45) bkt = "restricted";
    else if (bktNum >= 35) bkt = "rare";

    state.activeBgLimited = bg;
    state.activeClipBlocked = clip;
    state.activeWakeBlocked = wake;
    state.activeStandbyBucket = bkt;

    el.dBgSwitch.classList.toggle("on", bg);
    el.dBgSwitch.setAttribute("aria-checked", String(bg));
    el.dBgSub.textContent = bg ? "Background wake-ups restricted" : "Restrict secret wake-ups without freezing";

    el.dClipSwitch.classList.toggle("on", clip);
    el.dClipSwitch.setAttribute("aria-checked", String(clip));
    el.dWakeSwitch.classList.toggle("on", wake);
    el.dWakeSwitch.setAttribute("aria-checked", String(wake));

    el.dStandbySeg.querySelectorAll("[data-bucket]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.bucket === bkt);
    });
  }

  async function setAppOpToggle(op, nextBlocked, switchEl, onLabel, offLabel) {
    const pkg = state.activeDetailPkg;
    if (!pkg || !state.shizukuReady) { requestShizuku(); return; }
    switchEl.disabled = true;
    const res = await runShizuku(`appops set ${shQuote(pkg)} ${op} ${nextBlocked ? "ignore" : "allow"}`, 10000);
    switchEl.disabled = false;
    if (res.success) {
      switchEl.classList.toggle("on", nextBlocked);
      switchEl.setAttribute("aria-checked", String(nextBlocked));
      if (op === "RUN_ANY_IN_BACKGROUND") {
        state.activeBgLimited = nextBlocked;
        const app = state.appMap.get(pkg);
        if (app) app.bgLimited = nextBlocked;
        el.dBgSub.textContent = nextBlocked ? "Background wake-ups restricted" : "Restrict secret wake-ups without freezing";
        saveCache();
        renderAll();
      } else if (op === "READ_CLIPBOARD") {
        state.activeClipBlocked = nextBlocked;
      } else if (op === "WAKE_LOCK") {
        state.activeWakeBlocked = nextBlocked;
      }
      showSnack(nextBlocked ? onLabel : offLabel);
    } else {
      showSnack(res.error || "Could not update setting.");
    }
  }

  async function setStandbyBucket(bucket) {
    const pkg = state.activeDetailPkg;
    if (!pkg || !state.shizukuReady) { requestShizuku(); return; }
    const res = await runShizuku(`am set-standby-bucket ${shQuote(pkg)} ${bucket}`, 10000);
    if (res.success) {
      state.activeStandbyBucket = bucket;
      el.dStandbySeg.querySelectorAll("[data-bucket]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.bucket === bucket);
      });
      showSnack(`Standby set to ${bucket === "restricted" ? "Deep" : bucket === "rare" ? "Rare" : "Active"} ✓`);
    } else {
      showSnack(res.error || "Android did not allow changing standby bucket.");
    }
  }

  async function exportAppApk(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    const app = state.appMap.get(pkg);
    const rawName = (app ? app.name : prettyName(pkg)).replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || pkg;
    const ver = app && app.versionName ? `_v${String(app.versionName).replace(/[^a-zA-Z0-9._-]+/g, "")}` : "";
    const outPath = `/sdcard/Download/AppVault-APKs/${rawName}${ver}.apk`;
    if (btn) btn.disabled = true;
    const cmd = `src=$(pm path ${shQuote(pkg)} 2>/dev/null | head -n 1 | sed 's/^package://'); [ -n "$src" ] && mkdir -p /sdcard/Download/AppVault-APKs && cp "$src" ${shQuote(outPath)} && echo __OK__`;
    const res = await runShizuku(cmd, 25000);
    if (btn) btn.disabled = false;
    if (res.success && String(res.stdout || "").includes("__OK__")) {
      if (bridge && typeof bridge.scanMediaFile === "function") {
        try { bridge.scanMediaFile(outPath); } catch {}
      }
      flashButtonDone(btn, "Saved ✓");
      showSnack(`APK saved to Download/AppVault-APKs/`);
    } else {
      showSnack("Could not export APK.");
    }
  }

  async function removeBgLimit(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    if (btn) btn.disabled = true;
    const res = await runShizuku(`appops set ${shQuote(pkg)} RUN_ANY_IN_BACKGROUND allow`, 10000);
    if (btn) btn.disabled = false;
    if (res.success) {
      const app = state.appMap.get(pkg);
      if (app) app.bgLimited = false;
      flashButtonDone(btn, "Allowed ✓");
      saveCache();
      renderAll();
      showSnack("Background limit removed ✓");
    } else {
      showSnack(res.error || "Could not remove background limit.");
    }
  }

  function parseAppMemSummary(text) {
    const out = { pssKb: 0, rssKb: 0, swapKb: 0, rows: [] };
    const str = String(text || "");
    const mTotal = str.match(/TOTAL\s+PSS:\s*(\d+)\s+TOTAL\s+RSS:\s*(\d+)(?:\s+TOTAL\s+SWAP(?:\s+PSS)?:\s*(\d+))?/i);
    if (mTotal) {
      out.pssKb = Number(mTotal[1] || 0);
      out.rssKb = Number(mTotal[2] || 0);
      out.swapKb = Number(mTotal[3] || 0);
    }
    const labels = ["Java Heap", "Native Heap", "Code", "Stack", "Graphics", "Private Other", "System"];
    for (const lbl of labels) {
      const re = new RegExp(`^\\s*${lbl}:\\s*(\\d+)(?:\\s+(\\d+))?`, "im");
      const m = str.match(re);
      if (m) out.rows.push({ label: lbl, pssKb: Number(m[1] || 0) });
    }
    return out;
  }

  function parseProcStatusSums(text) {
    const out = { rssKb: 0, swapKb: 0, anonKb: 0, fileKb: 0, count: 0 };
    const blocks = String(text || "").split("__PROC__");
    for (const blk of blocks) {
      const mRss = blk.match(/^VmRSS:\s*(\d+)/im);
      const mSwap = blk.match(/^VmSwap:\s*(\d+)/im);
      const mAnon = blk.match(/^RssAnon:\s*(\d+)/im);
      const mFile = blk.match(/^RssFile:\s*(\d+)/im);
      if (mRss || mSwap) {
        out.count += 1;
        out.rssKb += Number((mRss && mRss[1]) || 0);
        out.swapKb += Number((mSwap && mSwap[1]) || 0);
        out.anonKb += Number((mAnon && mAnon[1]) || 0);
        out.fileKb += Number((mFile && mFile[1]) || 0);
      }
    }
    return out;
  }

  async function toggleMemoryDetails() {
    const pkg = state.activeDetailPkg;
    if (!pkg) return;
    const expanded = el.dMemToggle.getAttribute("aria-expanded") === "true";
    if (expanded) {
      el.dMemToggle.setAttribute("aria-expanded", "false");
      el.dMemBody.classList.add("hidden");
      return;
    }
    el.dMemToggle.setAttribute("aria-expanded", "true");
    el.dMemBody.classList.remove("hidden");
    if (el.dMemBody.dataset.loadedFor === pkg) return;

    el.dMemBody.innerHTML = `<p class="mem-note">Reading live memory breakdown...</p>`;
    const app = state.appMap.get(pkg);
    const res = await runShizuku(`dumpsys meminfo ${shQuote(pkg)} 2>/dev/null | sed -n '/App Summary/,/Objects/p'`, 3200);
    if (state.activeDetailPkg !== pkg) return;
    const summary = parseAppMemSummary(res.stdout || "");

    if (summary.pssKb || summary.rssKb) {
      el.dMemBody.dataset.loadedFor = pkg;
      const rowsHtml = summary.rows
        .filter((r) => r.pssKb > 0)
        .map((r) => `<div class="mem-sub-row"><span>${escapeHtml(r.label)}</span><strong class="num">${fmtRamKb(r.pssKb)}</strong></div>`)
        .join("");
      el.dMemBody.innerHTML = `
        <div class="mem-top-triple">
          <div class="mem-mini-box"><span class="mem-mini-lbl">PSS</span><span class="mem-mini-val pss num">${fmtRamKb(summary.pssKb)}</span></div>
          <div class="mem-mini-box"><span class="mem-mini-lbl">RSS</span><span class="mem-mini-val rss num">${fmtRamKb(summary.rssKb)}</span></div>
          <div class="mem-mini-box"><span class="mem-mini-lbl">Swap</span><span class="mem-mini-val swap num">${fmtRamKb(summary.swapKb)}</span></div>
        </div>
        ${rowsHtml ? `<div class="mem-sub-grid">${rowsHtml}</div>` : ""}
      `;
      return;
    }

    // Fallback for background-paused apps: read live /proc/<pid>/status instantly (~10ms)
    const procRes = await runShizuku(
      `for p in $(pidof ${shQuote(pkg)} 2>/dev/null); do echo __PROC__; grep -E 'VmRSS|VmSwap|RssAnon|RssFile' /proc/$p/status 2>/dev/null; done`,
      3000
    );
    if (state.activeDetailPkg !== pkg) return;
    const proc = parseProcStatusSums(procRes.stdout || "");
    if (!proc.count) {
      el.dMemBody.innerHTML = `<p class="mem-note">This app is not running in memory right now.</p>`;
      return;
    }
    el.dMemBody.dataset.loadedFor = pkg;
    const pssKb = (app && app.ramKb > 0) ? app.ramKb : 0;
    const subRows = [];
    if (proc.anonKb > 0) subRows.push({ label: "Private (Anon)", kb: proc.anonKb });
    if (proc.fileKb > 0) subRows.push({ label: "Shared / Code", kb: proc.fileKb });
    if (proc.count > 1) subRows.push({ label: "Processes", val: String(proc.count) });
    const rowsHtml = subRows.map((r) =>
      `<div class="mem-sub-row"><span>${escapeHtml(r.label)}</span><strong class="num">${r.val ? escapeHtml(r.val) : fmtRamKb(r.kb)}</strong></div>`
    ).join("");
    el.dMemBody.innerHTML = `
      <div class="mem-top-triple">
        <div class="mem-mini-box"><span class="mem-mini-lbl">PSS</span><span class="mem-mini-val pss num">${pssKb ? fmtRamKb(pssKb) : "—"}</span></div>
        <div class="mem-mini-box"><span class="mem-mini-lbl">RSS</span><span class="mem-mini-val rss num">${fmtRamKb(proc.rssKb)}</span></div>
        <div class="mem-mini-box"><span class="mem-mini-lbl">Swap</span><span class="mem-mini-val swap num">${fmtRamKb(proc.swapKb)}</span></div>
      </div>
      ${rowsHtml ? `<div class="mem-sub-grid">${rowsHtml}</div>` : ""}
      <p class="mem-note" style="margin-top:0">Live kernel readout (open the app briefly for Java/Native/Graphics split).</p>
    `;
  }

  async function toggleBgLimit() {
    await setAppOpToggle(
      "RUN_ANY_IN_BACKGROUND",
      !state.activeBgLimited,
      el.dBgSwitch,
      "Background limit enabled",
      "Background limit removed"
    );
  }

  async function launchApp(pkg) {
    if (bridge && typeof bridge.openApp === "function") {
      try { if (bridge.openApp(pkg)) return; } catch {}
    }
    if (!state.shizukuReady) { showSnack("Could not open app."); return; }
    const res = await runShizuku(`monkey -p ${shQuote(pkg)} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1`, 10000);
    if (!res.success) showSnack("Could not open app.");
  }

  async function openSysInfo(pkg) {
    if (bridge && typeof bridge.openAppSettings === "function") {
      try { if (bridge.openAppSettings(pkg)) return; } catch {}
    }
    if (!state.shizukuReady) { requestShizuku(); return; }
    await runShizuku(`am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:${shQuote(pkg)}`, 10000);
  }

  async function clearAppCache(pkg, btn) {
    if (!state.shizukuReady) { requestShizuku(); return; }
    if (btn) btn.disabled = true;
    const res = await runShizuku(`rm -rf /sdcard/Android/data/${shQuote(pkg)}/cache/* 2>/dev/null; pm trim-caches 1G 2>/dev/null; true`, 12000);
    if (btn) btn.disabled = false;
    if (res.success) {
      flashButtonDone(btn, "Cleared ✓");
      showSnack("Cache clear request sent.");
    } else {
      showSnack("Android did not allow clearing cache.");
    }
  }

  async function stopAllBackgroundUserApps() {
    if (!state.shizukuReady) { requestShizuku(); return; }
    const targets = state.apps.filter((a) =>
      !a.isDaemon && !a.removed && !a.isSystem && !a.protected && !state.pinnedPkgs.has(a.pkg) && a.ramKb > 0
    );
    if (!targets.length) {
      showSnack("No unpinned user apps running right now.");
      return;
    }
    const estKb = targets.reduce((sum, a) => sum + a.ramKb, 0);
    openConfirm(
      `Stop ${targets.length} background apps?`,
      `Unpinned user apps using ~${fmtRamKb(estKb)} will be force-stopped. Pinned and system apps stay untouched.`,
      async () => {
        el.topProgress.classList.remove("hidden");
        const cmds = targets.map((a) => `am force-stop ${shQuote(a.pkg)} >/dev/null 2>&1`);
        await runShizuku(cmds.join("; "), 28000);
        for (const a of targets) { a.ramKb = 0; a.procs = []; }
        el.topProgress.classList.add("hidden");
        readNativeMemory();
        saveCache();
        renderAll();
        showSnack(`${targets.length} apps stopped (~${fmtRamKb(estKb)} freed) ✓`);
      }
    );
  }

  async function runBatchAction(action) {
    const pkgs = Array.from(state.selectedPkgs);
    if (!pkgs.length) return;
    const safePkgs = action === "freeze"
      ? pkgs.filter((p) => !isProtectedPkg(p) && !state.pinnedPkgs.has(p))
      : pkgs;
    if (!safePkgs.length) {
      showSnack("Selected apps are protected or pinned.");
      return;
    }
    const mode = state.freezeMode;
    openConfirm(
      action === "freeze"
        ? `${mode === "suspend" ? "Suspend" : "Disable"} ${safePkgs.length} apps?`
        : `Force-stop ${safePkgs.length} apps?`,
      action === "freeze"
        ? "Protected and pinned apps are skipped automatically."
        : "Selected apps will be force-stopped to free RAM.",
      async () => {
        el.topProgress.classList.remove("hidden");
        const cmds = safePkgs.map((p) => {
          if (action !== "freeze") return `am force-stop ${shQuote(p)} >/dev/null 2>&1`;
          return mode === "suspend"
            ? `pm suspend --user 0 ${shQuote(p)} >/dev/null 2>&1; am force-stop ${shQuote(p)} >/dev/null 2>&1`
            : `pm disable-user --user 0 ${shQuote(p)} >/dev/null 2>&1; am force-stop ${shQuote(p)} >/dev/null 2>&1`;
        });
        await runShizuku(cmds.join("; "), 28000);
        for (const p of safePkgs) {
          const app = state.appMap.get(p);
          if (app) {
            app.ramKb = 0;
            app.procs = [];
            if (action === "freeze") {
              app.frozen = true;
              if (mode === "suspend") app.suspended = true;
              else app.disabled = true;
            }
          }
        }
        el.topProgress.classList.add("hidden");
        exitSelectMode();
        readNativeMemory();
        saveCache();
        renderAll();
        showSnack(`${safePkgs.length} apps ${action === "freeze" ? (mode === "suspend" ? "suspended" : "disabled") : "stopped"} ✓`);
      }
    );
  }

  async function unfreezeAllApps() {
    const frozen = state.apps.filter((a) => a.frozen && !a.removed && !a.isDaemon);
    if (!frozen.length) return;
    openConfirm(
      `Unfreeze ${frozen.length} apps?`,
      "All disabled and suspended apps will be enabled again.",
      async () => {
        el.topProgress.classList.remove("hidden");
        const cmds = frozen.map((a) =>
          `pm enable --user 0 ${shQuote(a.pkg)} >/dev/null 2>&1; pm unsuspend --user 0 ${shQuote(a.pkg)} >/dev/null 2>&1`
        );
        await runShizuku(cmds.join("; "), 28000);
        for (const a of frozen) {
          a.disabled = false;
          a.suspended = false;
          a.frozen = false;
        }
        el.topProgress.classList.add("hidden");
        saveCache();
        renderAll();
        showSnack(`${frozen.length} apps enabled ✓`);
      }
    );
  }

  // --- Backup Export / Import ---
  function exportBackup() {
    const payload = {
      app: "App Vault",
      exportedAt: new Date().toISOString(),
      theme: state.theme,
      freezeMode: state.freezeMode,
      pinned: Array.from(state.pinnedPkgs),
      tags: state.tagsByPkg,
      disabled: state.apps.filter((a) => a.disabled && !a.removed).map((a) => a.pkg),
      suspended: state.apps.filter((a) => a.suspended && !a.removed).map((a) => a.pkg),
    };
    const json = JSON.stringify(payload, null, 2);
    let saved = false;
    if (bridge && typeof bridge.writeFile === "function" && state.dataDir) {
      try { saved = Boolean(bridge.writeFile(`${state.dataDir}/backup.json`, json)); } catch {}
    }
    try { navigator.clipboard.writeText(json); } catch {}
    showSnack(saved ? "Backup saved to Data/app-vault/backup.json & copied ✓" : "Backup JSON copied to clipboard ✓");
  }

  function importBackup() {
    let raw = "";
    if (bridge && typeof bridge.readFile === "function" && state.dataDir) {
      try { raw = bridge.readFile(`${state.dataDir}/backup.json`) || ""; } catch {}
    }
    if (!raw || raw.trim().length < 5) {
      raw = window.prompt("Paste your App Vault backup JSON:") || "";
    }
    const data = safeParse(raw, null);
    if (!data || typeof data !== "object") {
      showSnack("No valid backup JSON found.");
      return;
    }
    if (data.theme === "system" || data.theme === "light" || data.theme === "dark") applyTheme(data.theme);
    if (data.freezeMode === "suspend" || data.freezeMode === "disable") state.freezeMode = data.freezeMode;
    if (Array.isArray(data.pinned)) state.pinnedPkgs = new Set(data.pinned.map(String));
    if (data.tags && typeof data.tags === "object") state.tagsByPkg = data.tags;
    savePrefs();
    updateSettingsView();
    renderAll();
    showSnack("Backup preferences restored ✓");
  }

  // --- Filtering & Sorting ---
  function getFilteredApps() {
    const q = state.search.trim().toLowerCase();
    const list = state.apps.filter((a) => {
      if (state.tab === "ram") {
        if (a.removed || a.ramKb <= 0) return false;
        if (!state.showSysProcs && (a.isDaemon || a.isSystem || a.protected)) return false;
      } else if (state.tab === "frozen") {
        if (a.removed || a.isDaemon) return false;
        if (state.frozenFilter === "disabled" && !a.disabled) return false;
        if (state.frozenFilter === "suspended" && !(a.suspended && !a.disabled)) return false;
        if (state.frozenFilter === "limited" && !a.bgLimited) return false;
        if (state.frozenFilter === "all" && !a.frozen && !a.bgLimited) return false;
      } else {
        if (a.isDaemon) return false;
        if (state.filter === "removed") {
          if (!a.removed) return false;
        } else {
          if (a.removed) return false;
          if (state.filter === "user" && a.isSystem) return false;
          if (state.filter === "system" && !a.isSystem) return false;
          if (state.filter === "running" && a.ramKb <= 0) return false;
          if (state.filter === "frozen" && !a.frozen) return false;
          if (state.filter === "limited" && !a.bgLimited) return false;
          if (state.filter === "uad_safe") {
            const u = getUadInfo(a.pkg);
            if (!u || u.removal.toLowerCase() !== "recommended") return false;
          }
          if (state.filter === "pinned" && !state.pinnedPkgs.has(a.pkg)) return false;
        }
        if (state.tagFilter && !getAppTags(a.pkg).includes(state.tagFilter)) return false;
      }
      if (q) {
        const tagMatch = getAppTags(a.pkg).some((t) => t.toLowerCase().includes(q));
        return a.name.toLowerCase().includes(q) || a.pkg.toLowerCase().includes(q) || tagMatch;
      }
      return true;
    });

    const sortKey = state.tab === "ram" ? "ram" : (state.tab === "frozen" ? "name" : state.sort);
    list.sort((a, b) => {
      if (sortKey === "ram") return (b.ramKb - a.ramKb) || (b.totalBytes - a.totalBytes) || a.name.localeCompare(b.name);
      if (sortKey === "size") return (b.totalBytes - a.totalBytes) || (b.ramKb - a.ramKb) || a.name.localeCompare(b.name);
      if (sortKey === "cache") return (b.cacheBytes - a.cacheBytes) || (b.dataBytes - a.dataBytes) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  // --- Rendering ---
  function updateChromeStatus() {
    if (state.loading) {
      el.shizukuDot.className = "status-dot busy";
      if (!state.shizukuReady && state.shizukuProbing) {
        el.topbarSub.textContent = "Connecting to Shizuku...";
        el.shizukuBanner.classList.add("hidden");
      }
      return;
    }

    if (state.shizukuReady) {
      el.shizukuDot.className = "status-dot ok";
      el.topbarSub.textContent = "Shizuku active";
      el.shizukuBanner.classList.add("hidden");
      return;
    }

    if (state.shizukuProbing) {
      el.shizukuDot.className = "status-dot busy";
      el.topbarSub.textContent = "Checking Shizuku...";
      el.shizukuBanner.classList.add("hidden");
      return;
    }

    if (state.shizukuRunnerDenied) {
      el.shizukuDot.className = "status-dot warn";
      el.topbarSub.textContent = "Runner permission required";
      el.bannerTitle.textContent = "Allow Shizuku in Runner";
      el.bannerBody.textContent = "MiniApp Runner blocked Shizuku access for App Vault. Enable Shizuku for this app in Settings.";
      el.btnShizukuConnect.textContent = "Retry";
      el.shizukuBanner.classList.remove("hidden");
    } else if (state.shizukuAvailable) {
      el.shizukuDot.className = "status-dot warn";
      el.topbarSub.textContent = "Shizuku permission needed";
      el.bannerTitle.textContent = "Grant Shizuku Permission";
      el.bannerBody.textContent = "Shizuku is running. Tap below to unlock RAM, storage sizes, freeze, suspend, and background limits.";
      el.btnShizukuConnect.textContent = "Grant Access";
      el.shizukuBanner.classList.remove("hidden");
    } else {
      el.shizukuDot.className = "status-dot";
      el.topbarSub.textContent = "Total RAM only (no Shizuku)";
      el.bannerTitle.textContent = "Shizuku Not Connected";
      el.bannerBody.textContent = "Start Shizuku (or tap Retry if it is already running) to unlock all controls.";
      el.btnShizukuConnect.textContent = "Retry";
      el.shizukuBanner.classList.remove("hidden");
    }
  }

  function renderTagFilterStrip() {
    const tags = getAllUsedTags();
    if (!tags.length) {
      el.tagFilterStrip.classList.add("hidden");
      el.tagFilterStrip.innerHTML = "";
      state.tagFilter = "";
      return;
    }
    el.tagFilterStrip.classList.remove("hidden");
    if (state.tagFilter && !tags.includes(state.tagFilter)) state.tagFilter = "";
    el.tagFilterStrip.innerHTML = tags.map((t) =>
      `<button class="filter-chip${state.tagFilter === t ? " active" : ""}" data-tag="${escapeHtml(t)}" type="button">#${escapeHtml(t)}</button>`
    ).join("");
  }

  function renderHero() {
    const { totalBytes, usedBytes, availBytes, pct, appsPssBytes } = state.mem;
    el.heroPct.textContent = String(Math.min(100, Math.max(0, Math.round(pct || 0))));
    el.heroUsed.textContent = totalBytes ? fmtBytes(usedBytes) : "—";
    el.heroFree.textContent = totalBytes ? fmtBytes(availBytes) : "—";

    const realApps = state.apps.filter((a) => !a.isDaemon && !a.removed);
    const liveAppsPss = appsPssBytes || realApps.reduce((acc, a) => acc + (a.ramKb > 0 ? a.ramKb * 1024 : 0), 0);
    const appsPct = totalBytes ? Math.min(pct, Math.round((liveAppsPss / totalBytes) * 100)) : 0;
    const sysPct = Math.max(0, pct - appsPct);
    el.segApps.style.width = `${appsPct}%`;
    el.segSys.style.width = `${sysPct}%`;
    const runningCount = realApps.filter((a) => a.ramKb > 0).length;
    const frozenCount = realApps.filter((a) => a.frozen).length;
    const totalStorage = realApps.reduce((acc, a) => acc + (a.totalBytes || 0), 0);

    el.statRunning.textContent = String(runningCount);
    el.statFrozen.textContent = String(frozenCount);
    el.statStorage.textContent = totalStorage > 0 ? fmtBytes(totalStorage) : "—";
    el.lastScanText.textContent = realApps.length > 0
      ? "Sorted by RAM · tap refresh to rescan"
      : "Tap refresh to scan apps";
  }

  function ramClass(kb) {
    const mb = kb / 1024;
    if (mb >= 400) return "high";
    if (mb >= 180) return "med";
    return "low";
  }

  function appMetaText(app) {
    if (app.removed) return "Removed for user · restorable";
    const metaParts = [];
    if (app.apkBytes > 0) metaParts.push(`APK ${fmtBytes(app.apkBytes)}`);
    if (app.dataBytes > 0) metaParts.push(`Data ${fmtBytes(app.dataBytes)}`);
    if (app.cacheBytes > 1024 * 1024) metaParts.push(`Cache ${fmtBytes(app.cacheBytes)}`);
    if (app.procs.length > 1) metaParts.push(`${app.procs.length} procs`);
    return metaParts.join(" · ") || (app.isDaemon ? "System kernel process" : app.isSystem ? "System app" : "User app");
  }

  function buildAppCardElement(app) {
    const card = document.createElement("article");
    card.className = "app-card";
    card.dataset.pkg = app.pkg;
    card.innerHTML = `
      <div class="app-row-main" data-open-detail="${escapeHtml(app.pkg)}">
        <span class="sel-check hidden"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></span>
        <div class="app-avatar"></div>
        <div class="app-info">
          <div class="app-name-row">
            <span class="app-name" dir="auto"></span>
            <span class="badges-slot"></span>
          </div>
          <span class="app-pkg"></span>
        </div>
        <div class="app-stats-col"></div>
      </div>
      <div class="app-actions hidden">
        <span class="meta-mini"></span>
        <span class="btns-slot"></span>
      </div>
    `;
    updateAppCardElement(card, app);
    return card;
  }

  function updateAppCardElement(card, app) {
    const isSel = state.selectedPkgs.has(app.pkg);
    const isPinned = state.pinnedPkgs.has(app.pkg);
    card.classList.toggle("frozen", Boolean(app.disabled));
    card.classList.toggle("suspended", Boolean(app.suspended && !app.disabled));
    card.classList.toggle("removed", Boolean(app.removed));
    card.classList.toggle("selected", isSel);

    const checkEl = card.querySelector(".sel-check");
    if (checkEl) checkEl.classList.toggle("hidden", !state.selectMode);

    applyAvatarElement(card.querySelector(".app-avatar"), app);

    const nameEl = card.querySelector(".app-name");
    if (nameEl && nameEl.textContent !== app.name) nameEl.textContent = app.name;

    const pkgEl = card.querySelector(".app-pkg");
    if (pkgEl && pkgEl.textContent !== app.pkg) pkgEl.textContent = app.pkg;

    const badgesSlot = card.querySelector(".badges-slot");
    if (badgesSlot) {
      const badges = [];
      if (app.removed) badges.push(`<span class="badge removed">Removed</span>`);
      if (app.disabled) badges.push(`<span class="badge frozen">Disabled</span>`);
      else if (app.suspended) badges.push(`<span class="badge suspended">Suspended</span>`);
      if (app.bgLimited) badges.push(`<span class="badge limited">BG Limited</span>`);
      if (isPinned) badges.push(`<span class="badge pinned">Pinned</span>`);
      if (app.protected) badges.push(`<span class="badge protected">Protected</span>`);
      else if (app.isSystem && !app.removed) {
        const uBadge = uadBadgeHtml(app.pkg);
        badges.push(uBadge || `<span class="badge sys">System</span>`);
      }
      const nextBadges = badges.join("");
      if (badgesSlot.dataset.sig !== nextBadges) {
        badgesSlot.dataset.sig = nextBadges;
        badgesSlot.innerHTML = nextBadges;
      }
    }

    const statsCol = card.querySelector(".app-stats-col");
    if (statsCol) {
      const ramHtml = !app.removed && app.ramKb > 0
        ? `<span class="ram-badge num ${ramClass(app.ramKb)}">${fmtRamKb(app.ramKb)}</span>`
        : "";
      const sizeVal = state.tab === "apps" && state.sort === "cache" ? app.cacheBytes : app.totalBytes;
      const sizeHtml = sizeVal > 0
        ? `<span class="size-sub num">${fmtBytes(sizeVal)}</span>`
        : (app.ramKb > 0 || app.removed ? "" : `<span class="size-sub">—</span>`);
      const nextStats = ramHtml + sizeHtml;
      if (statsCol.dataset.sig !== nextStats) {
        statsCol.dataset.sig = nextStats;
        statsCol.innerHTML = nextStats;
      }
    }

    const showActions = !state.selectMode && !app.isDaemon;
    const actionsRow = card.querySelector(".app-actions");
    if (actionsRow) {
      actionsRow.classList.toggle("hidden", !showActions);
      if (showActions) {
        const metaEl = actionsRow.querySelector(".meta-mini");
        const metaStr = appMetaText(app);
        if (metaEl && metaEl.textContent !== metaStr) metaEl.textContent = metaStr;

        const btnsSlot = actionsRow.querySelector(".btns-slot");
        if (btnsSlot) {
          let nextBtns = "";
          if (app.removed) {
            nextBtns = `<button class="btn-icon-inline" data-act="details" data-pkg="${escapeHtml(app.pkg)}" type="button" aria-label="Details" title="Details"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 8h.01"></path></svg></button><button class="btn-unfreeze compact" data-act="restore" data-pkg="${escapeHtml(app.pkg)}" type="button">Restore</button>`;
          } else if ((state.tab === "frozen" && state.frozenFilter === "limited") || (state.tab === "apps" && state.filter === "limited")) {
            const detailsBtn = `<button class="btn-icon-inline" data-act="details" data-pkg="${escapeHtml(app.pkg)}" type="button" aria-label="Manage and info" title="Manage &amp; Info"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 8h.01"></path></svg></button>`;
            nextBtns = detailsBtn + `<button class="btn-unfreeze compact" data-act="allowbg" data-pkg="${escapeHtml(app.pkg)}" type="button">Allow BG</button>`;
          } else {
            const detailsBtn = `<button class="btn-icon-inline" data-act="details" data-pkg="${escapeHtml(app.pkg)}" type="button" aria-label="Manage and info" title="Manage &amp; Info"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 8h.01"></path></svg></button>`;
            const stopBtn = app.ramKb > 0
              ? `<button class="btn-stop compact" data-act="stop" data-pkg="${escapeHtml(app.pkg)}" type="button">Stop</button>`
              : "";
            const freezeLabel = app.frozen
              ? (app.suspended && !app.disabled ? "Unsuspend" : "Enable")
              : (state.freezeMode === "suspend" ? "Suspend" : "Freeze");
            const freezeBtn = app.frozen
              ? `<button class="btn-unfreeze compact" data-act="unfreeze" data-pkg="${escapeHtml(app.pkg)}" type="button">${freezeLabel}</button>`
              : `<button class="btn-freeze compact" data-act="freeze" data-pkg="${escapeHtml(app.pkg)}" type="button"${app.protected ? " disabled" : ""}>${freezeLabel}</button>`;
            nextBtns = detailsBtn + stopBtn + freezeBtn;
          }
          if (btnsSlot.dataset.sig !== nextBtns) {
            btnsSlot.dataset.sig = nextBtns;
            btnsSlot.innerHTML = nextBtns;
          }
        }
      }
    }
  }

  function patchAppList(list) {
    const existing = new Map();
    Array.from(el.appList.children).forEach((node) => {
      if (node.dataset && node.dataset.pkg) existing.set(node.dataset.pkg, node);
    });

    const frag = document.createDocumentFragment();
    for (const app of list) {
      let card = existing.get(app.pkg);
      if (card) {
        existing.delete(app.pkg);
        updateAppCardElement(card, app);
      } else {
        card = buildAppCardElement(app);
      }
      frag.appendChild(card);
    }
    el.appList.replaceChildren(frag);
  }

  function renderAll() {
    renderHero();
    renderTagFilterStrip();

    el.ramHead.classList.toggle("hidden", state.tab !== "ram");
    el.controlsSection.classList.toggle("hidden", state.tab !== "apps");
    el.frozenHead.classList.toggle("hidden", state.tab !== "frozen");
    el.btnToggleSysProcs.classList.toggle("active", state.showSysProcs);

    const list = getFilteredApps();
    el.listCount.textContent = `${list.length} ${list.length === 1 ? "app" : "apps"}`;

    const allFrozen = state.apps.filter((a) => a.frozen && !a.removed && !a.isDaemon);
    const disCount = allFrozen.filter((a) => a.disabled).length;
    const suspCount = allFrozen.filter((a) => a.suspended && !a.disabled).length;
    const limCount = state.apps.filter((a) => a.bgLimited && !a.removed && !a.isDaemon).length;
    el.frozenSub.textContent = (allFrozen.length > 0 || limCount > 0)
      ? `${disCount} disabled · ${suspCount} suspended · ${limCount} limited`
      : "No apps are frozen or limited";
    el.btnUnfreezeAll.classList.toggle("hidden", allFrozen.length === 0 || state.frozenFilter === "limited");
    if (el.frozenFilterStrip) {
      el.frozenFilterStrip.querySelectorAll("[data-ff]").forEach((c) => {
        const key = c.dataset.ff;
        c.classList.toggle("active", key === state.frozenFilter);
        if (key === "all") c.textContent = `All (${allFrozen.length + state.apps.filter((a) => a.bgLimited && !a.frozen && !a.removed && !a.isDaemon).length})`;
        else if (key === "disabled") c.textContent = `Disabled (${disCount})`;
        else if (key === "suspended") c.textContent = `Suspended (${suspCount})`;
        else if (key === "limited") c.textContent = `BG Limited (${limCount})`;
      });
    }

    el.batchBar.classList.toggle("hidden", !state.selectMode);
    el.batchCount.textContent = String(state.selectedPkgs.size);
    el.btnBatchFreeze.textContent = state.freezeMode === "suspend" ? "Suspend" : "Freeze";
    el.btnSelectMode.classList.toggle("active", state.selectMode);

    if (list.length === 0) {
      el.appList.replaceChildren();
      el.emptyState.classList.remove("hidden");
      if (!state.shizukuReady && state.tab === "ram" && state.apps.length === 0) {
        el.emptyTitle.textContent = state.shizukuProbing ? "Connecting to Shizuku..." : "Waiting for Shizuku";
        el.emptyBody.textContent = state.shizukuProbing
          ? "Checking active Shizuku session."
          : "Connect Shizuku to view live RAM usage, sizes, and freeze controls.";
      } else if (!state.shizukuReady && state.tab === "ram") {
        el.emptyTitle.textContent = state.shizukuProbing ? "Loading live RAM..." : "Live RAM needs Shizuku";
        el.emptyBody.textContent = "Switch to All Apps to browse installed apps, or connect Shizuku for live RAM usage.";
      } else if (state.tab === "frozen") {
        el.emptyTitle.textContent = "No frozen apps";
        el.emptyBody.textContent = "Freeze or suspend any app from RAM or All Apps to pause it.";
      } else if (state.tab === "apps" && state.filter === "removed") {
        el.emptyTitle.textContent = "No removed system apps";
        el.emptyBody.textContent = "System apps you uninstall stay here so you can restore them anytime.";
      } else if (state.tab === "apps" && state.filter === "pinned") {
        el.emptyTitle.textContent = "No pinned apps";
        el.emptyBody.textContent = "Open any app and tap the Pin icon to protect it from Stop All and batch freezes.";
      } else {
        el.emptyTitle.textContent = "No results found";
        el.emptyBody.textContent = "Try adjusting your search or filter.";
      }
      return;
    }

    el.emptyState.classList.add("hidden");
    patchAppList(list);
  }

  // --- Detail Sheet ---
  function renderDetailTags(pkg) {
    const active = new Set(getAppTags(pkg));
    const allChoices = Array.from(new Set([...PRESET_TAGS, ...getAllUsedTags()]));
    el.dTagRow.innerHTML = allChoices.map((t) =>
      `<button class="tag-chip${active.has(t) ? " active" : ""}" data-toggle-tag="${escapeHtml(t)}" type="button">${active.has(t) ? "✓ " : ""}${escapeHtml(t)}</button>`
    ).join("") + `<button class="tag-chip" data-add-tag="1" type="button">+ Tag</button>`;
  }

  function openDetail(pkg) {
    const app = state.appMap.get(pkg);
    if (!app) return;
    state.activeDetailPkg = pkg;

    applyAvatarElement(el.dAvatar, app);
    el.dName.textContent = app.name;
    el.dPkg.textContent = app.versionName ? `${app.pkg} · v${app.versionName}` : app.pkg;

    const pinned = state.pinnedPkgs.has(pkg);
    el.dBtnPin.classList.toggle("active", pinned);
    el.dBtnPin.title = pinned ? "Unpin app" : "Pin (whitelist)";
    el.dBtnPin.classList.toggle("hidden", Boolean(app.isDaemon || app.removed));

    if (app.removed) {
      el.dBadge.className = "badge removed";
      el.dBadge.textContent = "Removed";
    } else if (app.disabled) {
      el.dBadge.className = "badge frozen";
      el.dBadge.textContent = "Disabled";
    } else if (app.suspended) {
      el.dBadge.className = "badge suspended";
      el.dBadge.textContent = "Suspended";
    } else if (app.protected) {
      el.dBadge.className = "badge protected";
      el.dBadge.textContent = "Protected";
    } else if (app.isSystem) {
      el.dBadge.className = "badge sys";
      el.dBadge.textContent = "System";
    } else {
      el.dBadge.className = "badge hidden";
    }

    el.dRam.textContent = !app.removed && app.ramKb > 0 ? fmtRamKb(app.ramKb) : "0 MB";
    el.dTotal.textContent = app.totalBytes > 0 ? fmtBytes(app.totalBytes) : "—";
    el.dApk.textContent = app.apkBytes > 0 ? fmtBytes(app.apkBytes) : "—";
    const dataTxt = app.dataBytes > 0 ? fmtBytes(app.dataBytes) : "—";
    const cacheTxt = app.cacheBytes > 0 ? fmtBytes(app.cacheBytes) : "—";
    el.dData.textContent = (app.dataBytes > 0 || app.cacheBytes > 0) ? `${dataTxt} · ${cacheTxt}` : "—";

    el.dProtectedNote.classList.toggle("hidden", !app.protected);
    if (app.protected) {
      if (app.pkg === "com.omerkurdi.miniapprunner" || app.pkg === "com.omer.miniapprunner") {
        el.dProtectedNote.textContent = "This app runs App Vault itself. Freezing is disabled so you can't lock yourself out.";
      } else if (app.pkg === "moe.shizuku.privileged.api" || app.pkg === "rikka.shizuku") {
        el.dProtectedNote.textContent = "Shizuku powers App Vault's controls. Freezing is disabled for safety.";
      } else if (app.pkg === "com.termux") {
        el.dProtectedNote.textContent = "Termux is protected to avoid breaking your scripts and tools.";
      } else {
        el.dProtectedNote.textContent = "This app is critical for Android. Freezing is disabled for device safety.";
      }
    }

    // UAD safety badge + description inside detail sheet
    const uad = getUadInfo(pkg);
    if (uad) {
      el.dUadCard.classList.remove("hidden");
      const r = uad.removal.toLowerCase();
      el.dUadBadge.className = r === "recommended"
        ? "badge uad-safe"
        : r === "advanced"
          ? "badge uad-adv"
          : r === "expert"
            ? "badge uad-exp"
            : "badge uad-unsafe";
      el.dUadBadge.textContent = uad.removal || "UAD";
      el.dUadList.textContent = `${uad.list} list`;
      el.dUadDesc.textContent = uad.description || "Listed in Universal Android Debloater database.";
    } else {
      el.dUadCard.classList.add("hidden");
    }

    if (!app.isDaemon && !app.removed && app.procs.length > 0) {
      el.dProcSection.classList.remove("hidden");
      el.dProcList.innerHTML = app.procs.slice(0, 8).map((p) =>
        `<div class="proc-row"><span>${escapeHtml(p.name)}</span><span>${fmtRamKb(p.ramKb)}</span></div>`
      ).join("");
    } else {
      el.dProcSection.classList.add("hidden");
    }

    el.dTagsSection.classList.toggle("hidden", Boolean(app.isDaemon));
    if (!app.isDaemon) renderDetailTags(pkg);

    if (app.removed) {
      el.dMemWrap.classList.add("hidden");
      el.dOpsGroup.classList.add("hidden");
      el.dBtnStop.disabled = true;
      el.dBtnFreeze.className = "btn-unfreeze lg";
      el.dBtnFreeze.textContent = "Restore";
      el.dBtnFreeze.disabled = false;
      el.dBtnAltFreeze.classList.add("hidden");
      el.dSecondaryRow.classList.add("hidden");
    } else {
      el.dSecondaryRow.classList.remove("hidden");
      el.dBtnStop.disabled = app.isDaemon || app.ramKb <= 0;
      if (app.frozen) {
        el.dBtnFreeze.className = "btn-unfreeze lg";
        el.dBtnFreeze.textContent = app.suspended && !app.disabled ? "Unsuspend" : "Enable";
        el.dBtnFreeze.disabled = false;
        el.dBtnAltFreeze.classList.add("hidden");
      } else {
        el.dBtnFreeze.className = "btn-freeze lg";
        el.dBtnFreeze.textContent = state.freezeMode === "suspend" ? "Suspend" : "Disable";
        el.dBtnFreeze.disabled = app.protected || app.isDaemon;
        if (!app.protected && !app.isDaemon) {
          el.dBtnAltFreeze.classList.remove("hidden");
          el.dBtnAltFreeze.textContent = state.freezeMode === "suspend" ? "Disable instead (hide icon)" : "Suspend instead (grayscale icon)";
        } else {
          el.dBtnAltFreeze.classList.add("hidden");
        }
      }
      el.dBtnLaunch.disabled = app.frozen || app.isDaemon;
      el.dBtnSysInfo.disabled = app.isDaemon;
      el.dBtnCache.disabled = app.isDaemon;
      el.dBtnUninstall.disabled = app.protected || app.isDaemon;
      el.dBtnUninstall.textContent = app.isSystem ? "Remove (User)" : "Uninstall";
      if (!app.isDaemon) loadBgLimitState(pkg);
      else el.dOpsGroup.classList.add("hidden");
      // Reset on-demand Memory Details accordion (shown only for active running apps)
      const showMem = !app.isDaemon && !app.removed && !app.frozen && state.shizukuReady;
      el.dMemWrap.classList.toggle("hidden", !showMem);
      el.dMemToggle.setAttribute("aria-expanded", "false");
      el.dMemBody.classList.add("hidden");
      el.dMemBody.dataset.loadedFor = "";
      el.dMemBody.innerHTML = "";
    }

    el.detailBackdrop.classList.remove("hidden");
    history.pushState({ view: "detail" }, "");
  }

  function closeDetail(fromPop = false) {
    if (el.detailBackdrop.classList.contains("hidden")) return;
    el.detailBackdrop.classList.add("hidden");
    state.activeDetailPkg = null;
    if (!fromPop && history.state && history.state.view === "detail") history.back();
  }

  // --- Settings Sheet ---
  function updateSettingsView() {
    el.themeModeSeg.querySelectorAll(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.theme === state.theme);
    });
    el.themeModeHint.textContent = state.theme === "system"
      ? "Automatically follows your phone's light/dark schedule."
      : (state.theme === "light" ? "Always uses light mode." : "Always uses AMOLED dark mode.");
    el.freezeModeSeg.querySelectorAll(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === state.freezeMode);
    });
    el.freezeModeHint.textContent = state.freezeMode === "suspend"
      ? "Suspend turns the icon grayscale and silences notifications while keeping it visible."
      : "Disable hides the app from your launcher and halts it completely.";
    const count = Object.keys(state.diskIcons).length;
    el.sIconCount.textContent = `${count} ${count === 1 ? "icon" : "icons"} stored offline`;
    el.sUadStatus.textContent = state.uadCount > 0
      ? `${state.uadCount} packages loaded offline`
      : "Not downloaded yet";
    el.sBtnLoadUad.textContent = state.uadCount > 0 ? "Update" : "Download";
  }

  function openSettings() {
    updateSettingsView();
    el.settingsBackdrop.classList.remove("hidden");
    history.pushState({ view: "settings" }, "");
  }

  function closeSettings(fromPop = false) {
    if (el.settingsBackdrop.classList.contains("hidden")) return;
    el.settingsBackdrop.classList.add("hidden");
    if (!fromPop && history.state && history.state.view === "settings") history.back();
  }

  // --- Confirm Dialog ---
  function openConfirm(title, body, onConfirm) {
    el.confirmTitle.textContent = title;
    el.confirmBody.textContent = body;
    state.confirmCallback = onConfirm;
    el.confirmBackdrop.classList.remove("hidden");
  }

  function closeConfirm() {
    el.confirmBackdrop.classList.add("hidden");
    state.confirmCallback = null;
  }

  // --- Timer Rim Snackbar ---
  function showSnack(text, actionLabel = null, onAction = null, durationMs = 3800) {
    clearTimeout(state.snackTimer);
    cancelAnimationFrame(state.snackRimAnim);
    el.snackText.textContent = text;
    if (actionLabel && onAction) {
      el.snackAction.textContent = actionLabel;
      el.snackAction.classList.remove("hidden");
      el.snackAction.onclick = () => {
        el.snackbar.classList.add("hidden");
        onAction();
      };
    } else {
      el.snackAction.classList.add("hidden");
      el.snackAction.onclick = null;
    }
    el.snackbar.classList.remove("hidden");

    const started = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - started) / durationMs);
      el.snackRim.style.transform = `scaleX(${1 - p})`;
      if (p < 1) state.snackRimAnim = requestAnimationFrame(tick);
    };
    state.snackRimAnim = requestAnimationFrame(tick);
    state.snackTimer = setTimeout(() => el.snackbar.classList.add("hidden"), durationMs);
  }

  // --- Multi-Select ---
  function exitSelectMode() {
    state.selectMode = false;
    state.selectedPkgs.clear();
    if (el.btnBatchSelectAll) el.btnBatchSelectAll.textContent = "All";
    renderAll();
  }

  // --- Tab Switch & Nuvio Spring Capsule Dock ---
  const dockButtons = Array.from(el.capsuleDock.querySelectorAll(".dock-btn"));
  let pillX = 0;
  let pillTargetX = 0;
  let pillVel = 0;
  let pillRaf = 0;
  let scrubbing = false;
  let holdTimer = 0;
  let activePointerId = null;
  let lastHapticIdx = -1;

  function buttonCenterX(btn) {
    return btn.offsetLeft + btn.offsetWidth / 2;
  }

  function movePillToButton(btn, immediate = false) {
    if (!btn) return;
    pillTargetX = btn.offsetLeft - 6;
    if (immediate) {
      pillX = pillTargetX;
      pillVel = 0;
      el.dockPill.style.transform = `translate3d(${pillX}px, 0, 0)`;
      return;
    }
    startPillSpring();
  }

  function startPillSpring() {
    if (pillRaf) return;
    const step = () => {
      const stiffness = 0.2;
      const damping = 0.72;
      const force = (pillTargetX - pillX) * stiffness;
      pillVel = (pillVel + force) * damping;
      pillX += pillVel;
      el.dockPill.style.transform = `translate3d(${pillX}px, 0, 0)`;

      const pillCenter = pillX + 6 + 24;
      if (scrubbing) {
        dockButtons.forEach((b) => {
          const dist = Math.abs(buttonCenterX(b) - pillCenter);
          const norm = Math.max(0, 1 - dist / 52);
          b.style.transform = `scale(${1 + norm * 0.18})`;
          b.style.color = norm > 0.35 ? "#f5f7fa" : "#7f8a9c";
        });
        el.dockTooltip.style.left = `${pillCenter}px`;
      }

      if (Math.abs(pillTargetX - pillX) > 0.25 || Math.abs(pillVel) > 0.25) {
        pillRaf = requestAnimationFrame(step);
      } else {
        pillX = pillTargetX;
        pillVel = 0;
        el.dockPill.style.transform = `translate3d(${pillX}px, 0, 0)`;
        pillRaf = 0;
      }
    };
    pillRaf = requestAnimationFrame(step);
  }

  function switchTab(tab) {
    state.tab = tab;
    dockButtons.forEach((b) => {
      const isActive = b.dataset.tab === tab;
      b.classList.toggle("active", isActive);
      b.style.transform = "";
      b.style.color = "";
      if (isActive) movePillToButton(b, false);
    });
    renderAll();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function nearestDockBtn(clientX) {
    let best = dockButtons[0];
    let bestDist = Infinity;
    dockButtons.forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = Math.abs(clientX - (r.left + r.width / 2));
      if (d < bestDist) { bestDist = d; best = b; }
    });
    return best;
  }

  function updateScrubAt(clientX) {
    const dockRect = el.capsuleDock.getBoundingClientRect();
    const minX = 0;
    const maxX = dockRect.width - 12 - 48;
    const localX = Math.max(minX, Math.min(maxX, clientX - dockRect.left - 30));
    pillTargetX = localX;
    startPillSpring();

    const nearest = nearestDockBtn(clientX);
    const nIdx = dockButtons.indexOf(nearest);
    if (nearest) {
      el.dockTooltip.textContent = nearest.dataset.label || "";
      el.dockTooltip.classList.remove("hidden");
      if (nIdx !== lastHapticIdx) {
        lastHapticIdx = nIdx;
        if (navigator.vibrate) try { navigator.vibrate(8); } catch {}
      }
    }
  }

  el.capsuleDock.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".dock-btn");
    if (!btn) return;
    activePointerId = e.pointerId;
    el.capsuleDock.setPointerCapture(e.pointerId);
    lastHapticIdx = dockButtons.indexOf(btn);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      scrubbing = true;
      el.capsuleDock.classList.add("scrubbing");
      updateScrubAt(e.clientX);
    }, 125);
  });

  el.capsuleDock.addEventListener("pointermove", (e) => {
    if (activePointerId !== e.pointerId || !scrubbing) return;
    updateScrubAt(e.clientX);
  });

  const endDockPointer = (e) => {
    if (activePointerId !== e.pointerId) return;
    clearTimeout(holdTimer);
    const targetBtn = nearestDockBtn(e.clientX);
    scrubbing = false;
    activePointerId = null;
    el.capsuleDock.classList.remove("scrubbing");
    el.dockTooltip.classList.add("hidden");
    dockButtons.forEach((b) => { b.style.transform = ""; b.style.color = ""; });
    if (targetBtn) switchTab(targetBtn.dataset.tab);
  };
  el.capsuleDock.addEventListener("pointerup", endDockPointer);
  el.capsuleDock.addEventListener("pointercancel", endDockPointer);

  // --- Smart Scroll-Reveal Chrome ---
  let lastScrollY = 0;
  let lastScrollTs = performance.now();
  let upAccum = 0;
  let downAccum = 0;

  window.addEventListener("scroll", () => {
    const y = window.scrollY || 0;
    const now = performance.now();
    const dy = y - lastScrollY;
    const dt = Math.max(16, now - lastScrollTs);
    const speed = Math.abs(dy) / dt;

    el.topbar.classList.toggle("scrolled", y > 10);

    if (y <= 16) {
      el.topbar.classList.remove("chrome-hidden");
      el.capsuleDock.classList.remove("chrome-hidden");
      upAccum = 0;
      downAccum = 0;
    } else if (dy > 0) {
      downAccum += dy;
      upAccum = 0;
      if (downAccum >= 22 && !state.selectMode) {
        el.topbar.classList.add("chrome-hidden");
        el.capsuleDock.classList.add("chrome-hidden");
      }
    } else if (dy < 0) {
      upAccum += -dy;
      downAccum = 0;
      if (upAccum >= 64 && speed >= 0.35) {
        el.topbar.classList.remove("chrome-hidden");
        el.capsuleDock.classList.remove("chrome-hidden");
      }
    }
    lastScrollY = y;
    lastScrollTs = now;
  }, { passive: true });

  // --- Events ---
  el.btnShizukuConnect.addEventListener("click", requestShizuku);
  el.btnRefresh.addEventListener("click", () => {
    state.shizukuProbing = !state.shizukuReady;
    state.shizukuRetryIndex = 0;
    refreshAll(true);
  });
  el.btnSettings.addEventListener("click", openSettings);
  el.btnStopAllBg.addEventListener("click", stopAllBackgroundUserApps);

  el.btnSelectMode.addEventListener("click", () => {
    if (state.selectMode) exitSelectMode();
    else {
      state.selectMode = true;
      state.selectedPkgs.clear();
      el.capsuleDock.classList.remove("chrome-hidden");
      renderAll();
    }
  });
  el.btnBatchSelectAll.addEventListener("click", () => {
    const visible = getFilteredApps().filter((a) => !a.isDaemon && !a.removed);
    if (!visible.length) return;
    const allSelected = visible.every((a) => state.selectedPkgs.has(a.pkg));
    if (allSelected) {
      visible.forEach((a) => state.selectedPkgs.delete(a.pkg));
      el.btnBatchSelectAll.textContent = "All";
    } else {
      visible.forEach((a) => state.selectedPkgs.add(a.pkg));
      el.btnBatchSelectAll.textContent = "None";
    }
    renderAll();
  });
  el.btnBatchCancel.addEventListener("click", exitSelectMode);
  el.btnBatchStop.addEventListener("click", () => runBatchAction("stop"));
  el.btnBatchFreeze.addEventListener("click", () => runBatchAction("freeze"));
  el.btnUnfreezeAll.addEventListener("click", unfreezeAllApps);

  el.btnToggleSysProcs.addEventListener("click", () => {
    state.showSysProcs = !state.showSysProcs;
    renderAll();
  });

  // Search
  el.btnSearchToggle.addEventListener("click", () => {
    el.searchBar.classList.toggle("hidden");
    if (!el.searchBar.classList.contains("hidden")) {
      el.searchInput.focus();
      if (state.tab === "ram") switchTab("apps");
    }
  });
  el.btnSearchBack.addEventListener("click", () => {
    el.searchBar.classList.add("hidden");
    el.searchInput.value = "";
    state.search = "";
    el.btnSearchClear.classList.add("hidden");
    renderAll();
  });
  el.searchInput.addEventListener("input", () => {
    state.search = el.searchInput.value;
    el.btnSearchClear.classList.toggle("hidden", !state.search);
    renderAll();
  });
  el.btnSearchClear.addEventListener("click", () => {
    el.searchInput.value = "";
    state.search = "";
    el.btnSearchClear.classList.add("hidden");
    el.searchInput.focus();
    renderAll();
  });

  // Filters, Tags & Sorts
  el.filterStrip.addEventListener("click", (e) => {
    const chip = e.target.closest(".filter-chip");
    if (!chip) return;
    state.filter = chip.dataset.filter;
    el.filterStrip.querySelectorAll(".filter-chip").forEach((c) => c.classList.toggle("active", c === chip));
    renderAll();
  });
  el.tagFilterStrip.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-tag]");
    if (!chip) return;
    const t = chip.dataset.tag;
    state.tagFilter = state.tagFilter === t ? "" : t;
    renderAll();
  });
  el.frozenFilterStrip.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ff]");
    if (!chip) return;
    state.frozenFilter = chip.dataset.ff;
    renderAll();
  });
  el.sortRow.addEventListener("click", (e) => {
    const pill = e.target.closest(".sort-pill");
    if (!pill) return;
    state.sort = pill.dataset.sort;
    el.sortRow.querySelectorAll(".sort-pill").forEach((p) => p.classList.toggle("active", p === pill));
    renderAll();
  });

  // List Clicks
  el.appList.addEventListener("click", (e) => {
    const actBtn = e.target.closest("[data-act]");
    if (actBtn) {
      e.stopPropagation();
      const pkg = actBtn.dataset.pkg;
      const act = actBtn.dataset.act;
      if (act === "stop") forceStopApp(pkg, actBtn);
      else if (act === "freeze") setAppFreezeMode(pkg, state.freezeMode, actBtn);
      else if (act === "unfreeze") setAppFreezeMode(pkg, "unfreeze", actBtn);
      else if (act === "restore") restoreRemovedApp(pkg, actBtn);
      else if (act === "allowbg") removeBgLimit(pkg, actBtn);
      else if (act === "details") openDetail(pkg);
      return;
    }
    const row = e.target.closest("[data-open-detail]");
    if (!row) return;
    const pkg = row.dataset.openDetail;
    if (state.selectMode) {
      if (state.selectedPkgs.has(pkg)) state.selectedPkgs.delete(pkg);
      else state.selectedPkgs.add(pkg);
      renderAll();
    } else {
      openDetail(pkg);
    }
  });

  // Detail Sheet Events
  el.dClose.addEventListener("click", () => closeDetail(false));
  el.detailBackdrop.addEventListener("click", (e) => {
    if (e.target === el.detailBackdrop) closeDetail(false);
  });
  el.dBtnPin.addEventListener("click", () => {
    const pkg = state.activeDetailPkg;
    if (!pkg) return;
    if (state.pinnedPkgs.has(pkg)) {
      state.pinnedPkgs.delete(pkg);
      showSnack("Removed from pinned list");
    } else {
      state.pinnedPkgs.add(pkg);
      showSnack("Pinned — protected from Stop All & batch freeze");
    }
    savePrefs();
    el.dBtnPin.classList.toggle("active", state.pinnedPkgs.has(pkg));
    renderAll();
  });
  el.dPkgBtn.addEventListener("click", async () => {
    if (!state.activeDetailPkg) return;
    try {
      await navigator.clipboard.writeText(state.activeDetailPkg);
      showSnack("Package name copied.");
    } catch {
      showSnack(state.activeDetailPkg);
    }
  });
  el.dMemToggle.addEventListener("click", toggleMemoryDetails);
  el.dBgSwitch.addEventListener("click", toggleBgLimit);
  el.dClipSwitch.addEventListener("click", () =>
    setAppOpToggle("READ_CLIPBOARD", !state.activeClipBlocked, el.dClipSwitch, "Clipboard read blocked", "Clipboard read allowed")
  );
  el.dWakeSwitch.addEventListener("click", () =>
    setAppOpToggle("WAKE_LOCK", !state.activeWakeBlocked, el.dWakeSwitch, "Wake lock blocked", "Wake lock allowed")
  );
  el.dStandbySeg.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-bucket]");
    if (btn) setStandbyBucket(btn.dataset.bucket);
  });
  el.dTagRow.addEventListener("click", (e) => {
    const pkg = state.activeDetailPkg;
    if (!pkg) return;
    const addBtn = e.target.closest("[data-add-tag]");
    if (addBtn) {
      const name = (window.prompt("New tag name (e.g. Banking, Travel):") || "").trim().slice(0, 18);
      if (!name) return;
      const list = new Set(getAppTags(pkg));
      list.add(name);
      state.tagsByPkg[pkg] = Array.from(list);
      savePrefs();
      renderDetailTags(pkg);
      renderTagFilterStrip();
      return;
    }
    const chip = e.target.closest("[data-toggle-tag]");
    if (!chip) return;
    const tag = chip.dataset.toggleTag;
    const set = new Set(getAppTags(pkg));
    if (set.has(tag)) set.delete(tag);
    else set.add(tag);
    if (set.size > 0) state.tagsByPkg[pkg] = Array.from(set);
    else delete state.tagsByPkg[pkg];
    savePrefs();
    renderDetailTags(pkg);
    renderTagFilterStrip();
  });
  el.dBtnStop.addEventListener("click", () => {
    if (state.activeDetailPkg) forceStopApp(state.activeDetailPkg, el.dBtnStop);
  });
  el.dBtnFreeze.addEventListener("click", () => {
    const pkg = state.activeDetailPkg;
    const app = pkg ? state.appMap.get(pkg) : null;
    if (!app) return;
    if (app.removed) restoreRemovedApp(pkg, el.dBtnFreeze);
    else setAppFreezeMode(pkg, app.frozen ? "unfreeze" : state.freezeMode, el.dBtnFreeze);
  });
  el.dBtnAltFreeze.addEventListener("click", () => {
    const pkg = state.activeDetailPkg;
    if (!pkg) return;
    const alt = state.freezeMode === "suspend" ? "disable" : "suspend";
    setAppFreezeMode(pkg, alt, el.dBtnAltFreeze);
  });
  el.dBtnLaunch.addEventListener("click", () => {
    if (state.activeDetailPkg) launchApp(state.activeDetailPkg);
  });
  el.dBtnSysInfo.addEventListener("click", () => {
    if (state.activeDetailPkg) openSysInfo(state.activeDetailPkg);
  });
  el.dBtnCache.addEventListener("click", () => {
    if (state.activeDetailPkg) clearAppCache(state.activeDetailPkg, el.dBtnCache);
  });
  el.dBtnExportApk.addEventListener("click", () => {
    if (state.activeDetailPkg) exportAppApk(state.activeDetailPkg, el.dBtnExportApk);
  });
  el.dBtnUninstall.addEventListener("click", () => {
    if (state.activeDetailPkg) uninstallApp(state.activeDetailPkg, el.dBtnUninstall);
  });

  // Settings Sheet Events
  el.sClose.addEventListener("click", () => closeSettings(false));
  el.settingsBackdrop.addEventListener("click", (e) => {
    if (e.target === el.settingsBackdrop) closeSettings(false);
  });
  el.themeModeSeg.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme]");
    if (!btn) return;
    applyTheme(btn.dataset.theme);
    savePrefs();
    updateSettingsView();
    renderAll();
  });
  el.freezeModeSeg.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mode]");
    if (!btn) return;
    state.freezeMode = btn.dataset.mode === "suspend" ? "suspend" : "disable";
    savePrefs();
    updateSettingsView();
    renderAll();
  });
  el.sBtnExport.addEventListener("click", exportBackup);
  el.sBtnImport.addEventListener("click", importBackup);
  el.sBtnLoadUad.addEventListener("click", downloadUadList);
  el.sBtnRebuildIcons.addEventListener("click", async () => {
    el.sBtnRebuildIcons.disabled = true;
    el.sBtnRebuildIcons.textContent = "Rebuilding...";
    await syncIconsOnly(true);
    el.sBtnRebuildIcons.disabled = false;
    el.sBtnRebuildIcons.textContent = "Rebuild";
    showSnack("Icon cache refreshed ✓");
  });

  // Confirm Dialog Events
  el.confirmCancel.addEventListener("click", closeConfirm);
  el.confirmBackdrop.addEventListener("click", (e) => {
    if (e.target === el.confirmBackdrop) closeConfirm();
  });
  el.confirmOk.addEventListener("click", () => {
    const cb = state.confirmCallback;
    closeConfirm();
    if (cb) cb();
  });

  // Android Back Handling
  window.addEventListener("popstate", () => {
    if (!el.settingsBackdrop.classList.contains("hidden")) {
      closeSettings(true);
    } else if (!el.detailBackdrop.classList.contains("hidden")) {
      closeDetail(true);
    } else if (!el.confirmBackdrop.classList.contains("hidden")) {
      closeConfirm();
    } else if (state.selectMode) {
      exitSelectMode();
    }
  });

  // Re-check Shizuku and live total RAM when returning to the app
  const recheckOnResume = () => {
    readNativeMemory();
    const wasReady = state.shizukuReady;
    const ready = checkShizukuState();
    updateChromeStatus();
    if (ready && !wasReady && state.apps.length === 0) {
      refreshAll(true);
    } else {
      renderHero();
    }
  };
  window.addEventListener("focus", recheckOnResume);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) recheckOnResume();
  });
  window.addEventListener("shizuku_state_changed", (e) => {
    const d = e && e.detail ? e.detail : null;
    if (!d) return;
    const wasReady = state.shizukuReady;
    state.shizukuAvailable = Boolean(d.available);
    state.shizukuReady = Boolean(d.available && d.granted);
    if (state.shizukuReady) {
      state.shizukuProbing = false;
      state.shizukuRunnerDenied = false;
      stopShizukuRetries();
    }
    updateChromeStatus();
    if (state.shizukuReady && !wasReady && state.apps.length === 0) refreshAll(true);
  });

  // --- Boot ---
  function init() {
    loadPrefs();
    applyTheme(state.theme);
    initDiskIconCache();
    loadUadFromDisk();
    loadCache();
    readNativeMemory();
    state.shizukuProbing = Boolean(bridge);
    checkShizukuState();
    updateChromeStatus();
    renderAll();

    requestAnimationFrame(() => {
      const activeBtn = el.capsuleDock.querySelector(".dock-btn.active");
      movePillToButton(activeBtn, true);
    });

    if (state.apps.length === 0) {
      if (state.shizukuReady || (bridge && (typeof bridge.getInstalledAppsAsync === "function" || typeof bridge.getInstalledApps === "function"))) {
        refreshAll(true);
      } else if (bridge) {
        scheduleShizukuRetry();
      } else {
        state.shizukuProbing = false;
        updateChromeStatus();
      }
    } else {
      if (state.canWriteDiskIcons && Object.keys(state.diskIcons).length === 0) {
        syncIconsOnly();
      }
      if (!state.shizukuReady && bridge) {
        scheduleShizukuRetry();
      } else if (!bridge) {
        state.shizukuProbing = false;
        updateChromeStatus();
      }
    }
  }

  init();
})();
