# Privacy

[Français](PRIVACY.fr.md)

**What leaves your computer.** When Vibe uses the browser, what it reads goes to the model provider set in Vibe, which is Mistral AI by default: the text and structure of pages, screenshots, tab titles and addresses, console messages and the addresses of network requests. This can include private information shown on the page. What the provider does with it depends on your Vibe account and its terms, not on this extension.

**Firefox with your own key.** The extension then sends the same data straight to `api.mistral.ai`, under the terms of your Mistral API account. Mistral says that requests made with its free Experiment plan [may be used for training](https://help.mistral.ai/en/articles/455206-how-can-i-try-the-api-for-free-with-the-experiment-plan). The key is kept in the extension storage, unencrypted, until you remove it in **Settings**.

**What is hidden.** When Vibe reads the structure of a page, the content of password fields and of recognised payment fields is replaced by a placeholder. This does not cover screenshots or secrets displayed as ordinary text.

**What this project collects.** Nothing. The extension and its local bridge have no server, no analytics and no advertising. The maintainer receives no data.

**What stays on your computer.**

- The websites you chose to always allow or block, in the browser's extension storage. You can change or forget them in the panel, under **Sites**.
- The activity shown in the panel (200 lines at most) and the permissions given for the session, in session storage, which the browser clears when it closes.
- The Vibe configuration file, where the installer adds one entry, and a backup of the previous version.
- Vibe keeps its own conversation history, which can include page content. Its settings decide that, not this extension.

**What Vibe can see.** Only tabs in the "Vibe" group, and only on websites you allowed. The titles and addresses of tabs in that group are visible to it.
