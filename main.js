// main.js — PromptGuard Desktop
// Electron main process: creates the floating widget window, registers the
// global hotkey, and handles constraint injection via clipboard + OS keystrokes.

const { app, BrowserWindow, globalShortcut, clipboard, ipcMain, Tray, Menu, nativeImage, screen } = require("electron");
const { execSync } = require("child_process");
const path  = require("path");
const Store = require("electron-store");

const store = new Store({ name: "promptguard" });

let mainWindow = null;
let tray       = null;

// ── Default constraints (same 20 as browser extension) ────────────────────────
const DEFAULT_CONSTRAINTS = [
  { id: "c1",  text: "Don't make up facts. Only state things you're confident are true.",                                        active: true  },
  { id: "c2",  text: "Back up factual claims with real, citable sources.",                                                       active: false },
  { id: "c3",  text: "Stick to what I asked. Don't add unrequested advice or extras.",                                           active: false },
  { id: "c4",  text: "Only use the files I've uploaded. Don't pull from outside knowledge.",                                     active: false },
  { id: "c5",  text: "Remember what we've discussed earlier in this chat before answering.",                                     active: false },
  { id: "c6",  text: "If something I said is unclear, ask before assuming.",                                                     active: false },
  { id: "c7",  text: "Be concise. Cut filler, repetition, and unnecessary preamble.",                                            active: false },
  { id: "c8",  text: "Show your reasoning step by step before giving a final answer.",                                           active: false },
  { id: "c9",  text: "Give both sides of any argument or recommendation.",                                                       active: false },
  { id: "c10", text: "Say when you're unsure. Don't present guesses as facts.",                                                  active: false },
  { id: "c11", text: "If there are multiple ways to approach this, list them with brief pros and cons.",                         active: false },
  { id: "c12", text: "Point out any errors, contradictions, or logical gaps in what I've said.",                                 active: false },
  { id: "c13", text: "When writing code, follow clean code standards and comment non-obvious parts.",                            active: false },
  { id: "c14", text: "Start long responses with a short summary.",                                                               active: false },
  { id: "c15", text: "Be clear about what's fact, what's opinion, and what's your own analysis.",                               active: false },
  { id: "c16", text: "Flag any legal, financial, or technical risks before proceeding.",                                         active: false },
  { id: "c17", text: "When comparing options, use the same criteria for each one.",                                              active: false },
  { id: "c18", text: "Reply in the same language I'm writing in.",                                                               active: false },
  { id: "c19", text: "If your info might be outdated, say so and give the date it's from.",                                      active: false },
  { id: "c20", text: "End your response by listing any assumptions you made.",                                                   active: false },
];

function getConstraints() {
  return store.get("constraints", DEFAULT_CONSTRAINTS);
}

// ── OS-level key simulation (no native deps) ───────────────────────────────────
// macOS  → AppleScript via osascript
// Windows → PowerShell SendKeys

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function pressKeys(keys) {
  // keys: array of key combos, e.g. ["cmd+a", "cmd+c"]
  const isMac = process.platform === "darwin";

  for (const combo of keys) {
    const parts   = combo.split("+");
    const key     = parts[parts.length - 1];
    const mods    = parts.slice(0, -1);

    if (isMac) {
      const modMap = { cmd: "command", ctrl: "control", shift: "shift", alt: "option" };
      const modStr = mods.map(m => modMap[m] || m).map(m => `${m} down`).join(", ");
      const script = modStr
        ? `tell application "System Events" to keystroke "${key}" using {${modStr}}`
        : `tell application "System Events" to keystroke "${key}"`;
      try { execSync(`osascript -e '${script}'`); } catch (_) {}
    } else {
      // Windows PowerShell SendKeys notation
      const modMap = { cmd: "^", ctrl: "^", shift: "+", alt: "%" };
      const keyMap = { enter: "{ENTER}", tab: "{TAB}", a: "a", c: "c", v: "v" };
      const modStr = mods.map(m => modMap[m] || "").join("");
      const keyStr = keyMap[key] || key;
      const sendKey = modStr ? `${modStr}${keyStr}` : keyStr;
      const ps = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${sendKey}')`;
      try { execSync(`powershell -Command "${ps}"`); } catch (_) {}
    }

    await sleep(60);
  }
}

async function pressEnter() {
  const isMac = process.platform === "darwin";
  if (isMac) {
    try { execSync(`osascript -e 'tell application "System Events" to key code 36'`); } catch (_) {}
  } else {
    const ps = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')`;
    try { execSync(`powershell -Command "${ps}"`); } catch (_) {}
  }
}

// ── Inject constraints into the focused input ──────────────────────────────────
async function injectAndSend() {
  const constraints = getConstraints();
  const active = constraints.filter(c => c.active);
  if (!active.length) {
    // No active constraints — just simulate Enter to send normally
    await pressEnter();
    return;
  }

  const suffix = "\n\nPromptGuard: " + active.map(c => c.text).join(" ");

  // 1. Save what's currently in the clipboard so we can restore it
  const savedClipboard = clipboard.readText();

  // 2. Select all text in the focused input field
  await pressKeys(["cmd+a"]);
  await sleep(80);

  // 3. Copy it to clipboard
  await pressKeys(["cmd+c"]);
  await sleep(150); // give the OS time to populate the clipboard

  // 4. Read, modify, write back
  const currentText = clipboard.readText();
  clipboard.writeText(currentText + suffix);
  await sleep(60);

  // 5. Select all again and paste the modified text
  await pressKeys(["cmd+a"]);
  await sleep(50);
  await pressKeys(["cmd+v"]);
  await sleep(80);

  // 6. Press Enter to send
  await pressEnter();

  // 7. Restore original clipboard after the message has been processed
  setTimeout(() => clipboard.writeText(savedClipboard), 1200);
}

// ── Window ─────────────────────────────────────────────────────────────────────
function createWindow() {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width:          320,
    height:         520,
    x:              sw - 340,
    y:              80,
    frame:          false,
    alwaysOnTop:    true,
    resizable:      false,
    skipTaskbar:    true,
    transparent:    false,
    backgroundColor: "#ffffff",
    webPreferences: {
      preload:          path.join(__dirname, "preload.js"),
      nodeIntegration:  false,
      contextIsolation: true,
    },
  });

  mainWindow.loadFile("renderer.html");
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
}

// ── Tray ───────────────────────────────────────────────────────────────────────
function createTray() {
  // Use a simple 16×16 blank icon; replace icon.png with your own asset
  const iconPath = path.join(__dirname, "icon.png");
  try {
    tray = new Tray(iconPath);
  } catch (_) {
    // Fallback: empty 16×16 image if icon.png is missing
    tray = new Tray(nativeImage.createEmpty());
  }

  tray.setToolTip("PromptGuard");
  const menu = Menu.buildFromTemplate([
    { label: "Show / Hide", click: toggleWindow },
    { type: "separator" },
    { label: "Quit", click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
  tray.on("click", toggleWindow);
}

function toggleWindow() {
  if (!mainWindow) return;
  mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
}

// ── IPC ────────────────────────────────────────────────────────────────────────
ipcMain.handle("get-constraints", () => getConstraints());

ipcMain.on("save-constraints", (_e, constraints) => {
  store.set("constraints", constraints);
});

ipcMain.on("close-window",   () => mainWindow && mainWindow.hide());
ipcMain.on("drag-window",    (_e, { dx, dy }) => {
  if (!mainWindow) return;
  const [x, y] = mainWindow.getPosition();
  mainWindow.setPosition(x + dx, y + dy);
});

ipcMain.on("inject-and-send", async () => {
  // Hide our window so focus snaps back to Claude desktop, then inject
  mainWindow && mainWindow.blur();
  await sleep(120);
  await injectAndSend();
});

// ── App lifecycle ──────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  createTray();

  // Global hotkey: Cmd/Ctrl + Shift + Enter
  const shortcut = "CommandOrControl+Shift+Return";
  globalShortcut.register(shortcut, async () => {
    await injectAndSend();
  });

  app.on("activate", () => {
    if (!mainWindow) createWindow();
  });
});

app.on("will-quit", () => globalShortcut.unregisterAll());

// Keep app running when all windows are closed (lives in tray)
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
