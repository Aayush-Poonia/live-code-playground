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
  var origLog = console.log;
  console.log = function () {
    var args = Array.prototype.map.call(arguments, function (a) {
      try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
    });
    window.parent.postMessage({ type: 'playground-log', message: args.join(' ') }, '*');
    origLog.apply(console, arguments);
  };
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
};
