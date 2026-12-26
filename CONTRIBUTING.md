# Contributing

[Français](CONTRIBUTING.fr.md)

Thank you for helping. English and French are both welcome.

## Problems, ideas, questions

- **Bug**: [open an issue](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/issues/new/choose) and fill in the form. Hide anything private in your screenshots and logs.
- **Idea or question**: [start a discussion](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/discussions).
- **Security flaw**: never in public, see [SECURITY.md](SECURITY.md).

## Pull requests

1. For a large change, open an issue or a discussion first, so that we agree on the direction.
2. Fork the repository and create a branch from `main`.
3. Keep one subject per pull request, and add or adapt a test when behaviour changes.
4. Run the tests below, then open the pull request and fill in its template.

Two rules guide the project:

- **Generic.** No fix or special case for a particular website. If a site fails, find the general cause and reproduce it in a small test page in `essais/`.
- **Safe by default.** A change must not remove a permission, a confirmation or a hidden value without saying so clearly.

Your contribution is published under the [Apache 2.0](LICENSE) license, as its section 5 says.

## How it works

```
Vibe <-> pont/serveur-mcp.js <-> pont/relais.js <-> extension/ <-> web page
      MCP                local channel   native messaging   debugger
```

- `extension/`: `fond.js` (service worker), `outils.js` (tools), `onglets.js` (tabs), `autorisations.js` (permissions), `page.js` (runs in pages), `panneau.*` (side panel).
- `firefox/`: the files that replace or complete `extension/` in the Firefox version. `node construire.js` assembles it in `dist/firefox`.
- `pont/`: the MCP server started by Vibe, and the bridge started by the browser.
- `essais/`: the tests.

Names and comments in the code are in French. New ones may be in English. Text shown to the user goes through `L("English", "Français")`; if you do not speak French, write the English text twice and say so in the pull request. Text meant only for the model is in English.

## Tests

You need Node.js 22 or later and Vibe (`pip install mistral-vibe`). The model is simulated: no Mistral key is needed.

```
npm ci
npx playwright install chromium
npm run verifier
npm run essai:installateur
npm run essai:langue
VIBE_EXE=/path/to/vibe npm run essai:outils
VIBE_EXE=/path/to/vibe npm run essai:discussion
VIBE_APP_SERVER=/path/to/vibe-app-server npm run essai:bureau
FIREFOX=/path/to/firefox GECKODRIVER=/path/to/geckodriver npm run essai:firefox
FIREFOX=/path/to/firefox GECKODRIVER=/path/to/geckodriver npm run essai:android
```

`essai:android` imitates Firefox for Android on a computer: it does not replace a real phone. Run the last six one after the other: they use the same ports.

GitHub Actions is set up to run them on Linux and Windows for each pull request. [Plumber](https://github.com/getplumber/plumber) also checks the workflows, with the settings in `.plumber.yaml`. To run it on your computer:

```
PLUMBER_DISABLE_GITHUB_API=1 plumber analyze
```

Without the GitHub API, the checks that need it (known flaws, archived actions) are skipped.
