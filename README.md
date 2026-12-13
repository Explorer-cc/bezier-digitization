# Bezier Digitization

[Open the editor](https://explorer-cc.github.io/bezier-digitization/) · [中文说明](README.zh-CN.md)

Browser-based curve digitization and export tool for tracing reference images into editable cubic Bezier paths.

## Features

- Upload a reference image from file selection, drag-and-drop, or clipboard paste.
- Pan and zoom the canvas while tracing.
- Move, resize, rotate, lock, and adjust opacity for reference images.
- Draw freehand strokes and simplify them into editable cubic Bezier curves.
- Trace point-by-point cubic Bezier paths.
- Edit curve anchors and control handles directly on the canvas.
- Snap to calibrated grid points and nearby path endpoints.
- Set the origin and calibrate the X and Y axes independently.
- Export selected curves as TikZ, LuaDraw, or CeTZ code.

## Coordinate calibration

1. Choose **Move** and drag the black origin to the intersection of the axes in the reference image.
2. Drag the blue handle horizontally to mark a known distance. It stays to the right of the origin: positive X points right and positive Y points up.
3. In **Coordinate Calibration** on the left, enter the number of X and Y units represented by that same distance. Both start at `1`. Use positive numbers, including decimals.

For example, with a 100 px reference, X = 2 and Y = 5, a point 50 px right and 20 px above the origin exports as `(1,1)`. The grid, snapping and all three export formats use the same calibration. Changing it leaves the traced paths in place and can be undone.

## Development

Install dependencies with the project-local pnpm store:

```powershell
pnpm install --store-dir .pnpm-store
```

Start the development server:

```powershell
pnpm dev --host 127.0.0.1 --port 5189 --strictPort
```

Run checks and tests with Node.js 22 and pnpm 11. Install Chromium once for the Playwright tests. Stop the dev server first so the tests can use port 5189.

```powershell
pnpm check
pnpm test
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

Build for production:

```powershell
pnpm build
```

## GitHub Pages Build

This app is deployed as a static SvelteKit site. For a GitHub Pages project path, build with the repository base path:

```powershell
$env:BASE_PATH='/bezier-digitization'
pnpm check
pnpm test
pnpm build
$env:E2E_PREVIEW='1'
pnpm test:e2e
pnpm preview
```

The static build output is written to `build/`. A successful Pages build should include:

- `build/index.html`
- `build/404.html`
- generated assets under `build/_app/`

Deployment is handled by `.github/workflows/deploy.yml` on pushes to `main` and manual workflow runs. In the GitHub repository settings, set `Settings > Pages > Source` to `GitHub Actions`.

## Import Methods

Supported reference-image import methods:

- file picker
- image drag-and-drop
- clipboard paste

If the browser cannot decode a new image, the editor reports the error and keeps the existing image, including its position, size, rotation and opacity.

Each successful import or replacement is one undo step. Pressing `Ctrl+Z` while dragging an anchor, image or calibration handle cancels only that drag. Press it again to undo the previous edit.

## Export Formats

The export panel currently supports:

- TikZ paths using `\draw[]` and `.. controls .. and ..`. The empty options let the surrounding document control the style.
- LuaDraw `g:Dbezier(...)` for open paths and `g:Dpath(...)` for closed paths
- CeTZ `bezier(...)` output

Export precision is configurable in the UI.

## Tech Stack

- SvelteKit 2
- Svelte 5 runes
- TypeScript
- Paper.js
- Tailwind CSS through `@tailwindcss/vite`
- Vitest for unit tests and Playwright for browser tests
- pnpm
