# PromptGuard Desktop

A floating widget that appends your active constraints to every message you send in Claude desktop (or any AI app).

## Setup

**Requirements:** Node.js 18+ installed.

```bash
# 1. Put all files in a folder, e.g. ~/promptguard-desktop
cd ~/promptguard-desktop

# 2. Install dependencies (one-time)
npm install

# 3. Run
npm start
```

## How to use

1. **Start the app** — a small floating widget appears in the top-right corner of your screen.
2. **Toggle constraints** on or off using the switches.
3. When you're ready to send a message in Claude desktop:
   - Type your message normally in Claude desktop.
   - Either click **⬆ Inject & Send** in the widget, **or** press the global hotkey while your cursor is in Claude's input field.
4. PromptGuard will select your message, append the active constraints, and press Enter to send — all automatically.

## Global hotkey

| Platform | Hotkey              |
|----------|---------------------|
| macOS    | `⌘ + ⇧ + Return`   |
| Windows  | `Ctrl + Shift + Enter` |

## Permissions (macOS only)

On macOS, the first time you use Inject & Send you may be prompted to grant **Accessibility** permissions to the app (or to Terminal/your shell if running via `npm start`).

Go to: **System Settings → Privacy & Security → Accessibility** and enable the app.

Without this, AppleScript cannot simulate keypresses.

## Files

| File            | Purpose                                      |
|-----------------|----------------------------------------------|
| `main.js`       | Electron main process, hotkey, key simulation|
| `preload.js`    | Secure IPC bridge                            |
| `renderer.html` | Floating widget UI                           |
| `package.json`  | Dependencies                                 |

## Adding a tray icon

Place a 16×16 PNG named `icon.png` in the same folder as `main.js`.
If no icon is found the tray entry still works, just without a custom icon.
