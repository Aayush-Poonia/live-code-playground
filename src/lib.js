// Pure helpers: combining code, building the preview document, and
// encoding/decoding a shareable URL hash. No DOM, no React — testable in Node.

export function combineCode({ html, css, js }) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${css || ''}</style>
</head>
<body>
${html || ''}
<script>
window.addEventListener('error', function (e) {
  window.parent.postMessage({ type: 'playground-error', message: e.message }, '*');
});
(function () {
  function fmt(args) {
    return Array.prototype.map.call(args, function (a) {
      try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
    }).join(' ');
  }
  var origLog = console.log, origWarn = console.warn, origError = console.error;
  console.log = function () { window.parent.postMessage({ type: 'playground-log', message: fmt(arguments) }, '*'); origLog.apply(console, arguments); };
  console.warn = function () { window.parent.postMessage({ type: 'playground-warn', message: fmt(arguments) }, '*'); origWarn.apply(console, arguments); };
  console.error = function () { window.parent.postMessage({ type: 'playground-error', message: fmt(arguments) }, '*'); origError.apply(console, arguments); };
})();
try {
${js || ''}
} catch (err) {
  window.parent.postMessage({ type: 'playground-error', message: err.message }, '*');
}
<\/script>
</body>
</html>`;
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const s = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeShare({ html, css, js }) {
  return '#code=' + toBase64Url(JSON.stringify({ html, css, js }));
}

export function decodeShare(hash) {
  if (!hash || !hash.startsWith('#code=')) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(hash.slice(6)));
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      html: typeof parsed.html === 'string' ? parsed.html : '',
      css: typeof parsed.css === 'string' ? parsed.css : '',
      js: typeof parsed.js === 'string' ? parsed.js : '',
    };
  } catch {
    return null;
  }
}

// Preview widths in px (null = fill the column). Used by the size toggle.
export const PREVIEW_SIZES = { desktop: null, tablet: 768, mobile: 390 }
export function previewWidth(size) {
  return Object.prototype.hasOwnProperty.call(PREVIEW_SIZES, size) ? PREVIEW_SIZES[size] : null
}

export function countLinesChars(text) {
  const s = typeof text === 'string' ? text : ''
  return { lines: s === '' ? 0 : s.split('\n').length, chars: s.length }
}

// Simple, safe formatter: re-indents lines by nesting depth only.
// It never rewrites tokens, so it cannot change what the code does.
export function formatCode(lang, code) {
  const text = typeof code === 'string' ? code : ''
  if (!text.trim()) return text
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l !== '')
  const indent = '  '
  let depth = 0
  const out = []
  for (const line of lines) {
    const opens = (line.match(/[{[(]/g) || []).length
    const closes = (line.match(/[}\])]/g) || []).length
    // HTML: a closing tag, or a line that only closes, drops a level first.
    const startsClosing = lang === 'html' ? /^<\/[a-zA-Z]/.test(line) : /^[}\])]/.test(line)
    const isVoidHtml = lang === 'html' && /\/>$/.test(line) && !/^<\//.test(line)
    const openTag = lang === 'html' && /^<[a-zA-Z][^>]*>$/.test(line) && !/^<\//.test(line) && !isVoidHtml
    const closeTag = lang === 'html' && /^<\/[a-zA-Z]/.test(line)
    if (lang === 'html') {
      if (closeTag) depth = Math.max(0, depth - 1)
      out.push(indent.repeat(depth) + line)
      if (openTag) depth++
      continue
    }
    const indentDepth = startsClosing ? Math.max(0, depth - 1) : depth
    out.push(indent.repeat(indentDepth) + line)
    depth = Math.max(0, depth + opens - closes)
  }
  return out.join('\n')
}

export const BLANK_CODE = { html: '', css: '', js: '' }

export const TEMPLATES = {
  landing: {
    name: 'Landing page',
    html: `<header>
  <h1>Ship it.</h1>
  <p>A tiny landing page, built live in the browser.</p>
  <button id="cta">Get started</button>
</header>
<section>
  <div class="card"><h2>Fast</h2><p>No build step. No waiting.</p></div>
  <div class="card"><h2>Simple</h2><p>HTML, CSS and JS. That is all.</p></div>
  <div class="card"><h2>Yours</h2><p>Save it, share it, download it.</p></div>
</section>`,
    css: `body { font-family: system-ui, sans-serif; margin: 0; color: #1a1a1a; background: #fff; }
header { padding: 48px 24px; text-align: center; background: #f4f4f2; border-bottom: 1px solid #ddd; }
h1 { font-size: 44px; margin: 0 0 8px; }
p { color: #555; }
button { background: #1a1a1a; color: #fff; border: none; padding: 12px 24px; font-size: 16px; cursor: pointer; }
button:hover { background: #333; }
section { display: flex; gap: 16px; padding: 24px; flex-wrap: wrap; }
.card { flex: 1; min-width: 160px; border: 1px solid #ddd; padding: 16px; }
.card h2 { margin: 0 0 6px; font-size: 18px; }`,
    js: `document.getElementById('cta').addEventListener('click', function () {
  console.log('Get started clicked');
  this.textContent = 'Welcome aboard';
});`,
  },
  animation: {
    name: 'Button animation',
    html: `<div class="wrap">
  <button id="btn">Hover and click me</button>
  <p id="msg">Clicks: 0</p>
</div>`,
    css: `body { margin: 0; display: grid; place-items: center; min-height: 100vh; background: #fff; font-family: system-ui, sans-serif; }
.wrap { text-align: center; }
button { font-size: 18px; padding: 16px 32px; background: #2563eb; color: #fff; border: none; cursor: pointer; transition: transform .15s, background .15s; }
button:hover { transform: scale(1.08); background: #1d4ed8; }
button:active { transform: scale(0.96); }
p { color: #555; }`,
    js: `let n = 0;
document.getElementById('btn').addEventListener('click', function () {
  n++;
  document.getElementById('msg').textContent = 'Clicks: ' + n;
  console.log('clicked', n, 'times');
});`,
  },
  todo: {
    name: 'Todo app',
    html: `<div class="app">
  <h1>Todo</h1>
  <div class="row">
    <input id="task" placeholder="Add a task...">
    <button id="add">Add</button>
  </div>
  <ul id="list"></ul>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f4f4f2; margin: 0; }
.app { max-width: 420px; margin: 32px auto; background: #fff; border: 1px solid #ddd; padding: 20px; }
h1 { margin: 0 0 12px; font-size: 22px; }
.row { display: flex; gap: 8px; }
input { flex: 1; padding: 10px; border: 1px solid #ccc; font-size: 15px; }
button { padding: 10px 16px; background: #1a1a1a; color: #fff; border: none; cursor: pointer; }
ul { list-style: none; padding: 0; margin: 16px 0 0; }
li { padding: 10px 4px; border-bottom: 1px solid #eee; cursor: pointer; }
li.done { text-decoration: line-through; color: #999; }`,
    js: `const input = document.getElementById('task');
const list = document.getElementById('list');
function addTask() {
  const text = input.value.trim();
  if (!text) return;
  const li = document.createElement('li');
  li.textContent = text;
  li.addEventListener('click', () => li.classList.toggle('done'));
  list.appendChild(li);
  console.log('Added task:', text);
  input.value = '';
  input.focus();
}
document.getElementById('add').addEventListener('click', addTask);
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(); });`,
  },
  calculator: {
    name: 'Calculator',
    html: `<div class="calc">
  <div id="display">0</div>
  <div class="keys">
    <button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button data-k="/" class="op">/</button>
    <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button data-k="*" class="op">x</button>
    <button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button data-k="-" class="op">-</button>
    <button data-k="0">0</button><button data-k=".">.</button><button data-k="C" class="op">C</button><button data-k="+" class="op">+</button>
    <button data-k="=" class="eq">=</button>
  </div>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f4f4f2; margin: 0; display: grid; place-items: center; min-height: 100vh; }
.calc { width: 260px; background: #fff; border: 1px solid #ddd; padding: 16px; }
#display { font-size: 28px; text-align: right; padding: 12px; border: 1px solid #ddd; margin-bottom: 12px; min-height: 52px; overflow: hidden; }
.keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
button { padding: 14px 0; font-size: 18px; background: #f4f4f2; border: 1px solid #ddd; cursor: pointer; }
button:hover { background: #eee; }
button.op { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
button.eq { grid-column: span 4; background: #2563eb; color: #fff; border-color: #2563eb; }`,
    js: `let current = '', prev = null, op = null;
const display = document.getElementById('display');
function show(v) { display.textContent = v; }
function calc(a, b, o) {
  if (o === '+') return a + b;
  if (o === '-') return a - b;
  if (o === '*') return a * b;
  if (o === '/') return b === 0 ? 'Error' : a / b;
  return b;
}
document.querySelectorAll('.keys button').forEach(function (btn) {
  btn.addEventListener('click', function () {
    const k = btn.dataset.k;
    if (k === 'C') { current = ''; prev = null; op = null; show('0'); return; }
    if (k === '=') {
      if (op && current !== '') { const r = calc(prev, parseFloat(current), op); show(String(r)); current = String(r); prev = null; op = null; }
      return;
    }
    if (['+', '-', '*', '/'].includes(k)) {
      if (current !== '') { prev = parseFloat(current); op = k; current = ''; }
      return;
    }
    current += k;
    show(current);
  });
});`,
  },
  clock: {
    name: 'Digital clock',
    html: `<div class="clock-wrap">
  <p id="time">--:--:--</p>
  <p id="date"></p>
  <button id="toggle">24-hour: on</button>
</div>`,
    css: `body { font-family: ui-monospace, Menlo, Consolas, monospace; background: #1a1a1a; color: #fff; margin: 0; display: grid; place-items: center; min-height: 100vh; }
.clock-wrap { text-align: center; }
#time { font-size: 56px; margin: 0; letter-spacing: 2px; }
#date { color: #aaa; font-size: 16px; margin: 8px 0 20px; }
button { background: #fff; color: #1a1a1a; border: none; padding: 10px 18px; font-size: 15px; cursor: pointer; }`,
    js: `let use24 = true;
function tick() {
  const now = new Date();
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  let suffix = '';
  if (!use24) { suffix = h >= 12 ? ' PM' : ' AM'; h = h % 12 || 12; }
  document.getElementById('time').textContent = String(h).padStart(2, '0') + ':' + m + ':' + s + suffix;
  document.getElementById('date').textContent = now.toDateString();
}
document.getElementById('toggle').addEventListener('click', function () {
  use24 = !use24;
  this.textContent = '24-hour: ' + (use24 ? 'on' : 'off');
  tick();
});
tick();
setInterval(tick, 1000);`,
  },
  navbar: {
    name: 'Navbar + form validation',
    html: `<nav>
  <strong>MySite</strong>
  <a href="#">Home</a><a href="#">About</a><a href="#">Contact</a>
</nav>
<form id="signup" novalidate>
  <h1>Sign up</h1>
  <label>Name <input id="name" type="text" placeholder="Your name"></label>
  <p class="err" id="nameErr"></p>
  <label>Email <input id="email" type="email" placeholder="you@example.com"></label>
  <p class="err" id="emailErr"></p>
  <label>Password <input id="password" type="password" placeholder="At least 8 characters"></label>
  <p class="err" id="passwordErr"></p>
  <button type="submit">Create account</button>
  <p id="ok"></p>
</form>`,
    css: `body { font-family: system-ui, sans-serif; background: #f4f4f2; margin: 0; color: #1a1a1a; }
nav { display: flex; gap: 16px; align-items: center; background: #1a1a1a; color: #fff; padding: 12px 20px; }
nav strong { margin-right: 8px; }
nav a { color: #ddd; text-decoration: none; }
form { max-width: 380px; margin: 32px auto; background: #fff; border: 1px solid #ddd; padding: 20px; }
h1 { margin: 0 0 12px; font-size: 22px; }
label { display: block; font-size: 14px; margin-top: 12px; }
input { display: block; width: 100%; margin-top: 4px; padding: 10px; border: 1px solid #ccc; font-size: 15px; box-sizing: border-box; }
input.bad { border-color: #b91c1c; }
.err { color: #b91c1c; font-size: 13px; margin: 4px 0 0; min-height: 16px; }
button { margin-top: 16px; width: 100%; padding: 12px; background: #2563eb; color: #fff; border: none; font-size: 16px; cursor: pointer; }
#ok { color: #166534; font-weight: 600; }`,
    js: `document.getElementById('signup').addEventListener('submit', function (e) {
  e.preventDefault();
  const name = document.getElementById('name');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  let ok = true;
  function check(input, errId, valid, msg) {
    document.getElementById(errId).textContent = valid ? '' : msg;
    input.classList.toggle('bad', !valid);
    if (!valid) ok = false;
  }
  check(name, 'nameErr', name.value.trim().length >= 2, 'Enter your name (at least 2 characters).');
  check(email, 'emailErr', /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.value.trim()), 'Enter a valid email address.');
  check(password, 'passwordErr', password.value.length >= 8, 'Password must be at least 8 characters.');
  document.getElementById('ok').textContent = ok ? 'Account created. Welcome, ' + name.value.trim() + '!' : '';
  if (ok) console.log('Form valid for', email.value.trim());
});`,
  },
};
