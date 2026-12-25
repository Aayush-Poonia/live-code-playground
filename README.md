# Live Code Playground

Write HTML, CSS and JavaScript in the browser and see the result live. No
sign-up, no server, no build step.

## What it does

- **Three editors** — HTML, CSS and JS. Tabs on mobile, side-by-side with the
  preview on desktop.
- **Live preview** — a sandboxed iframe that updates as you type (debounced),
  with a Run button to refresh immediately, an auto-run toggle, and Desktop /
  Tablet / Mobile preview widths plus fullscreen preview.
- **Console panel** — `console.log()`, `console.warn()` and `console.error()`
  output and runtime errors from your code are captured and shown below the
  preview, with All / Logs / Warnings / Errors filters and counts.
- **Save snippets** — saved to localStorage only, load, duplicate, rename or
  delete them any time.
- **Share via URL** — the code is compressed into the URL hash, so opening the
  link loads the same code.
- **Download** — export everything as a single standalone `.html` file.
- **Editor extras** — Ctrl+Enter to run, Ctrl+S to save, a Format button that
  re-indents the active pane, a line/character count, and a Clear button that
  resets to a blank starter.
- **Templates** — six to start from: a landing page, a button animation, a
  working todo app, a calculator, a digital clock, and a navbar with form
  validation.

## How it works

The three panes are combined into one HTML document (your CSS in a `<style>`
tag, your JS in a `<script>` tag) and loaded into a sandboxed iframe
(`sandbox="allow-scripts allow-forms"`). The preview page wraps `console.log`,
`console.warn` and `console.error` and window errors and posts them back to
the parent window, which shows them in the console panel. Nothing is sent to
any server — the only network request is loading the app itself.

## Run it

```bash
npm install
npm run build
npm run preview
```

Tests: `npm test` (42 checks — code combining, share-URL encode/decode
round-trip including unicode, templates, preview sizes, line/character
counts, and the formatter). Browser checks:
`node screenshot.cjs` (Playwright, serves the production build).

## Tech

React + Vite. Free forever, no paid APIs, no ML models.
