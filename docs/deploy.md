# Deploying the web app

`pnpm --filter @game/web build` writes a static site to `apps/web/dist/`. Any static host works; the host and domain are still open (PLAN §11 item 10). Serve the site from the domain root, or set Vite's `base` and rebuild: the service worker and the manifest follow it.

## Headers

| Files | `Cache-Control` | Why |
|---|---|---|
| `/assets/*` (hashed JS, CSS, worker) | `public, max-age=31536000, immutable` | The file name changes with the content. |
| `/daily/YYYY/*.json` | `public, max-age=31536000, immutable` | Daily files are never edited once published (PLAN §7.2). |
| `/index.html` | `no-cache` | It names the current hashed bundles. |
| `/daily/manifest.json` | `no-cache` | It grows when new dailies are added; the app also asks for revalidation. |
| `/sw.js` | `no-cache` | Browsers must see a new service worker promptly. Never cache it for long. |
| `/manifest.webmanifest`, `/icons/*`, `/licenses.txt` | `no-cache` (or a short max-age) | Not hashed; they are precached by the service worker per build. |

`no-cache` means "store it, but revalidate before use"; it does not mean "do not store".

## Content Security Policy

Send the CSP from `apps/web/index.html` as a header as well, and keep it identical:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'
```

- `worker-src 'self'` allows the service worker and the engine Web Worker.
- `manifest-src 'self'` allows the web manifest.
- Nothing is loaded from another origin, so no other source needs to be added.

## HTTPS and the service worker

Service workers only run on HTTPS (or `localhost`). The host must serve `/sw.js` with a JavaScript MIME type and from the scope root (`/`), because the worker's scope is its folder.

## What works offline

- The service worker precaches the whole build (shell, bundles, both themes, the engine worker, icons, `licenses.txt`) on the first visit. Sounds are synthesised in code, so there are no audio files.
- Free play, including generating a puzzle in the Web Worker, works offline.
- `/daily/manifest.json` is fetched network-first with a 3 s timeout, then the cached copy is used.
- Each `/daily/YYYY/*.json` is cached the first time it is opened (cache-first, at most 60 files). A daily that was never fetched is not available offline; the app never generates dailies itself.

## Updates

Each build gets its own precache (named from a hash of the build). A new service worker installs in the background and waits; the app then shows "New version available — Reload". The page reloads only after the player clicks Reload, so a game in progress is never interrupted. Old precaches are deleted when the new worker activates.

## Manual checks after a deploy

1. Open the site, wait a few seconds, switch the network off (browser dev tools) and reload: Home loads, a new puzzle generates.
2. Deploy a new build, open the site again, and check that the banner appears and Reload loads the new version.
3. Chrome: Application tab, Manifest: no errors, installable.

## Deploy a fresh build only

Always deploy the output of a fresh `pnpm build`. The E2E web server copies the CLI's daily
fixtures (2027-01-01 to 2027-01-07) into `apps/web/dist/daily/`, so a `dist/` left over from an
E2E run contains fake daily puzzles for the first real dates.
