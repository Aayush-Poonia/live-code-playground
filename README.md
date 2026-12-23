# Live Code Playground

Write HTML, CSS and JavaScript in the browser and see the result live. No
sign-up, no server, no build step.

## What it does

- **Three editors** — HTML, CSS and JS. Tabs on mobile, side-by-side with the
  preview on desktop.
- **Live preview** — a sandboxed iframe that updates as you type (debounced),
  with a Run button to refresh immediately.
- **Console panel** — `console.log()` output and runtime errors from your code
  are captured and shown below the preview.
- **Save snippets** — saved to localStorage only, load or delete them any time.
- **Share via URL** — the code is compressed into the URL hash, so opening the
  link loads the same code.
- **Download** — export everything as a single standalone `.html` file.
- **Templates** — a landing page, a button animation, and a working todo app to
  start from.

## How it works

The three panes are combined into one HTML document (your CSS in a `<style>`
tag, your JS in a `<script>` tag) and loaded into a sandboxed iframe
(`sandbox="allow-scripts"`). The preview page wraps `console.log` and window
errors and posts them back to the parent window, which shows them in the
console panel. Nothing is sent to any server — the only network request is
loading the app itself.

## Run it

```bash
npm install
npm run build
npm run preview
```

Tests: `npm test` (19 checks — code combining, share-URL encode/decode
round-trip including unicode, templates). Browser checks:
`node screenshot.cjs` (Playwright, serves the production build).

## Tech

React + Vite. Free forever, no paid APIs, no ML models.
