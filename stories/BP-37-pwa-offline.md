# BP-37 · PWA / offline (optional)

| Field | Value |
|---|---|
| Milestone | M8 (optional; needs a product decision, PLAN §11 Q10) |
| Size | **S** |
| Model | **Sonnet 5.5** |
| Depends on | BP-30 |
| Plan refs | PLAN §11 Q10 (hosting, PWA, cache strategy), §7.2 (immutable daily files, short-TTL manifest), §6.11 (CSP) |

## Goal
Make the game installable and playable offline: free play always works offline, and today's daily works offline once it has been fetched.

**Don't start until Q10 is answered "yes, PWA for v1".**

## Spec
- Use `vite-plugin-pwa` (a dev dependency of the web app only; justify it in the PR, or hand-write a small service worker if preferred).
- **Precache:** the app shell, JS/CSS chunks, both themes, icons and sounds.
- **Runtime caching:**
  - `/daily/manifest.json`: **NetworkFirst**, 3 s timeout, then cache
  - `/daily/YYYY/*.json`: **CacheFirst**, max 60 entries (the files are immutable)
- **Updates:** use `registerType: 'prompt'`. When a new version is waiting, show a small banner "New version available — Reload", and never auto-reload during a game.
- `manifest.webmanifest`: name "Balloons", short_name "Balloons", theme colours from the balloons theme tokens, icons 192/512 plus a maskable one (original artwork only).
- Hosting headers note in `docs/deploy.md`:
  - `Cache-Control: public, max-age=31536000, immutable` for `/daily/YYYY/*.json` and hashed assets
  - `no-cache` for `index.html`, `manifest.json` and `sw.js`
  - the CSP from BP-23 as a header as well
- Make sure the CSP still allows the service worker (`worker-src 'self'`).

## Acceptance criteria
- [ ] E2E (chromium): load the app, then go offline (`context.setOffline(true)`) and reload. Home loads, a 6×6 puzzle generates and plays, and today's daily (fetched before) opens.
- [ ] Lighthouse PWA "installable" check passes.
- [ ] The update banner appears when a new service worker is waiting (test with two builds, or a manual note in the PR).
