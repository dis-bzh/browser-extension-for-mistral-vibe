# Unofficial browser extension for Mistral Vibe

> **Unofficial.** This is a personal project. It is not made, reviewed or supported by Mistral AI. "Mistral" and "Vibe" belong to their owner and are used here only to say what the extension works with.

[Français](README.fr.md)

An extension for Brave, Chrome and Chromium that lets [Mistral Vibe](https://github.com/mistralai/mistral-vibe) read and control the browser tabs you share with it, in the way Claude in Chrome does. You write your request in Vibe Desktop, and Vibe opens pages, reads, clicks and fills in forms in your own browser. It is generic: nothing is tuned for a particular website.

**Local bridge, remote model.** The MCP server and its link with the extension run on your own computer. This project has no server of its own, no extra account and no analytics, and your signed-in sessions stay in your browser. It is not fully local, though: what Vibe reads (page text, screenshots) is sent to the AI provider set in Vibe, Mistral AI by default, because that is where the model runs. Details in [Privacy](PRIVACY.md).

**Status: early prototype.** It has been used on one Windows PC with Vibe Desktop. The automated tests have so far only run on Linux with a simulated model. Read [Security](SECURITY.md) and [Privacy](PRIVACY.md) before you use it.

## Install on Windows

You need [Node.js](https://nodejs.org) (LTS version) and Vibe Desktop, opened at least once. The Vibe command line is not required.

1. Download the code (**Code > Download ZIP**), unzip it, and double-click `installer.bat`. No administrator rights are needed.
2. In Brave, open `brave://extensions` and turn on **Developer mode**. In Chrome, the address is `chrome://extensions`.
3. Click **Load unpacked** and paste the path shown by the installer (`%LOCALAPPDATA%\PiloteVibe\extension`).
4. Click the green icon of the extension, or press Alt+Shift+V.
5. Quit Vibe Desktop completely, then open it again.

The installer adds an entry named `navigateur` ("browser") to `%USERPROFILE%\.vibe\config.toml`. Your previous file is kept next to it as `config.toml.avant-pilote-vibe`.

On Linux, run `node installer.js` instead of step 1.

## Use

- **From Vibe Desktop**: open a local **Code** session (not a cloud session) and ask, for example, "With the browser, open wikipedia.org and summarize the home page". Vibe keeps its usual tools and its own permission prompts. The extension panel shows what it does, and lets you allow or stop it.
- **From the panel**, only if the Vibe command line is also installed and signed in: open a website and write your request. In this mode Vibe has no terminal and no access to your files, except a file you agree to send to a website.
- **From a terminal**: run `vibe` and ask it to use the browser. Vibe keeps its usual tools and its own permission prompts.

Vibe only sees the tabs of the green "Vibe" group. The "started debugging this browser" banner is expected: it is what makes real clicks possible. Cancelling it stops Vibe.

The interface is in French when the browser is in French, and in English otherwise.

## What is protected

- Each new website needs your permission.
- Buying, sending, publishing, deleting and similar actions ask for confirmation. Detection relies on French and English button text and on icon names, so **it can miss some**. Choosing "Allowed, no confirmation" for a website turns this off there.
- Uploading a file, running code, pasting your clipboard and filling a payment field always ask for confirmation.
- Vibe never types into a password field.
- A malicious page can try to influence the model. Do not use this prototype on your bank or on a sensitive account, and use a separate browser profile.

More in [SECURITY.md](SECURITY.md).

## Uninstall

Run `desinstaller.bat` (on Linux, `node installer.js --desinstaller`), then remove the extension in `brave://extensions`.

## Help and contribute

- Something does not work: [open an issue](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose).
- A question or an idea: [start a discussion](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions).
- A fix: read [CONTRIBUTING.md](CONTRIBUTING.md) and open a pull request.
- A security flaw: do not open an issue, follow [SECURITY.md](SECURITY.md).

English and French are both welcome. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[Apache 2.0](LICENSE)
