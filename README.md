# Unofficial browser extension for Mistral Vibe

[Français](README.fr.md)

**Let [Mistral Vibe](https://github.com/mistralai/mistral-vibe) use your own browser**: it opens pages, reads, clicks and fills in forms in Brave, Chrome or Chromium, from a request you write in Vibe Desktop.

> **Unofficial**: a personal project, not affiliated with Mistral AI. **Early prototype**: used on one Windows PC so far.

## Highlights

- 🖥️ **Works from Vibe Desktop.** No command line needed.
- 🔑 **Your browser, your sessions.** Vibe works on the sites where you are already signed in, without your passwords.
- ✋ **You stay in control.** Each new site needs your permission, sensitive actions ask for confirmation, and one click on Stop halts Vibe.
- 👁️ **Only the tabs you share.** Vibe sees the green "Vibe" tab group, nothing else.
- 🔌 **Local MCP server.** The link between Vibe and the browser runs on your computer: no third-party server, no extra account, no analytics.
- 🌍 **Any website.** Nothing is tuned for a particular site.

**Not everything is local**: what Vibe reads (page text, screenshots) goes to the AI provider set in Vibe, Mistral AI by default. See [Privacy](PRIVACY.md).

## Install on Windows

You need [Node.js](https://nodejs.org) (LTS) and Vibe Desktop, opened at least once.

1. **Code > Download ZIP**, unzip, then double-click `installer.bat`.
2. Open `brave://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose `%LOCALAPPDATA%\PiloteVibe\extension`.
4. Quit Vibe Desktop completely, then open it again.

The installer adds a `navigateur` entry to Vibe's `config.toml` and keeps a backup. On Linux, run `node installer.js` for step 1; it shows the folder to choose.

## Firefox, on a computer or Android (experimental)

Two ways to use it: with **your own [Mistral API key](https://console.mistral.ai)**, without Vibe or a computer (the only way on Android), or with **Vibe Desktop** on a computer.

- **Try it on a computer:** run `node construire.js`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and choose `dist/firefox/manifest.json`. Firefox removes it when it closes.
- **Android and permanent installation** need a file signed by Mozilla.

Add the key in the panel, under **Settings**, or press **Connect** there to use Vibe Desktop (run `installer.bat` first). Only one browser at a time can be connected to Vibe Desktop.

Firefox does not let extensions make real clicks: they are simulated, and some websites may ignore them. The page console cannot be read. **Not tried on a real phone or on Windows yet.**

## Use

In Vibe Desktop, open a local **Code** session (not a cloud one) and ask:

> With the browser, open wikipedia.org and summarize the home page.

Click the extension icon (or Alt+Shift+V) to follow, allow or stop. The "started debugging this browser" banner is expected; cancelling it stops Vibe.

If the Vibe command line is installed, you can also ask from a terminal or from the extension panel.

## Limits

- Sensitive actions are recognised by French and English button text and by icon names: **some can be missed**.
- A malicious page can try to influence the model. Use a separate browser profile, without your bank or sensitive accounts.

Read [Security](SECURITY.md) before you start.

## Help and contribute

[Report a bug](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose) · [Ask or suggest](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions) · [Contribute](CONTRIBUTING.md) · [Report a security flaw](SECURITY.md) · [Changelog](CHANGELOG.md)

To uninstall, run `desinstaller.bat` (Linux: `node installer.js --desinstaller`), then remove the extension from the browser.

License: [Apache 2.0](LICENSE)
