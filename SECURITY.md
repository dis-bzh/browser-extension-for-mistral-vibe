# Security

[Français](SECURITY.fr.md)

## Report a flaw

Please **do not open a public issue**. Use [Report a vulnerability](https://github.com/dis-bzh/browser-extension-for-mistral-vibe/security/advisories/new) (tab **Security** of the repository): only the maintainer sees your message. If that page is not available, open an issue that only asks for a private contact, without any detail.

Say which version you use, what an attacker can do and how to reproduce it. This is a personal project maintained in spare time: there is no guaranteed response time and no reward. Only the latest version receives fixes.

## Known risks

This extension gives a language model control of a real browser with your signed-in accounts. Please know this before you install it:

- **Broad permissions.** The extension asks for access to all websites and for the browser's debugging interface, which it needs for real clicks and screenshots. Its own code limits it to the tabs of the "Vibe" group and to the websites you allowed.
- **Pages can lie to the model.** Text in a page can contain instructions meant for the model (prompt injection). Page content is marked as untrusted, but no marking is fully reliable.
- **Confirmations can miss actions.** Sensitive buttons are recognised by their French or English text and by icon names. A button in another language, or with an unclear icon, may be clicked without a confirmation. "Allowed, no confirmation" turns this check off for a website.
- **Other programs of your account.** The browser and Vibe talk through a local channel (named pipe on Windows, socket file elsewhere), without a password. A program already running under your user account could use it to send commands. Website permissions and confirmations still apply.
- **Vibe's other tools.** From Vibe Desktop or a terminal, Vibe keeps its usual tools (files, commands) with its own permission prompts. A malicious page could try to make it use them. Only the chat in the extension panel runs without them.

## Safe use

Use a separate browser profile, without your bank or your main mailbox. Allow websites for the session only, read each confirmation, and press **Stop** as soon as something looks wrong.
