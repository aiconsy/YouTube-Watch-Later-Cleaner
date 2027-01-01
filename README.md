# YouTube Watch Later Cleaner

A Manifest V3 Chrome extension that automates Watch Later playlist actions on YouTube. It is a community side project, not an official YouTube product. The extension is DOM-dependent and has not been verified against a real logged-in account; YouTube UI changes may break it.

## Features and current status

- **Remove watched videos** — invokes YouTube's native menu action when detected. Menu labels vary by locale and are best-effort.
- **Remove all videos** — sequential UI-driven removal with confirmation, optional local-storage export, progress and Stop control.
- **Export playlist data** — saves titles and URLs in `chrome.storage.local`; it does not currently download a JSON file. Export requires the playlist's items to be loaded by the page.

The current release has automated fixture tests and CI, but the extension itself remains dependent on YouTube's changing UI. No claim is made that automated tests validate current YouTube behavior.

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions` (or the equivalent extensions page in your Chromium browser).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `extension/`.
4. Open `https://www.youtube.com/playlist?list=WL`, then click the extension. Reload the playlist after installing or reloading the extension.

## Usage

Use the popup controls on the Watch Later playlist. **Remove All** asks for confirmation and offers an export-first option. Export data is stored locally by the extension; retrieve it from extension storage tooling if needed. A Stop request takes effect between UI actions and waits, not in the middle of a YouTube click already underway.

## Development and checks

Requires Node.js 24 or newer; no runtime npm dependencies.

```sh
npm test
npm run lint
npm run build
```

`npm run lint` also checks the manifest against the Chrome Web Store limits and Manifest V3 rules: the 45/132 character limits for name and description, no Manifest V2 keys, no unreviewed permission, no `<all_urls>` host permission, https-only content script matches, and no remote code or `unsafe-eval` in the extension policy.

`npm run build` creates `dist/youtube-watch-later-cleaner.zip`, containing the contents of `extension/` at the ZIP root, suitable as a Chrome Web Store upload candidate. Review it and test the unpacked extension manually before submission.

## Project structure

- `extension/` — Manifest V3 extension files and icons
- `tests/` — Node DOM-fixture tests for the content script
- `scripts/` — syntax/manifest checks and ZIP packaging
- `.github/workflows/ci.yml` — test and lint checks

## License

MIT — see `LICENSE`.

