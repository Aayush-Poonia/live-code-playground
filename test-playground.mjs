import { combineCode, countLinesChars, encodeShare, decodeShare, formatCode, previewWidth, TEMPLATES } from './src/lib.js'

let pass = 0, fail = 0
function check(name, ok) { if (ok) { pass++; console.log('PASS', name) } else { fail++; console.log('FAIL', name) } }

const code = { html: '<h1 id="x">Hi</h1>', css: 'h1 { color: red; }', js: "console.log('hello'); document.getElementById('x').textContent = 'Changed';" }
const doc = combineCode(code)
check('combine includes html', doc.includes('<h1 id="x">Hi</h1>'))
check('combine includes css in style tag', doc.includes('<style>h1 { color: red; }</style>'))
check('combine includes js', doc.includes("console.log('hello')"))
check('combine captures console.log', doc.includes('playground-log'))
check('combine captures errors', doc.includes('playground-error'))

// Share URL round-trip, including unicode
const tricky = { html: '<p>café — emoji 🎉</p>', css: 'p { color: #2563eb; }', js: 'console.log("ünïcode ✓")' }
const hash = encodeShare(tricky)
check('share hash starts with #code=', hash.startsWith('#code='))
check('share hash payload has no + / or = padding', !/[+/=]/.test(hash.slice(6)))
const back = decodeShare(hash)
check('share round-trip html', back && back.html === tricky.html)
check('share round-trip css', back && back.css === tricky.css)
check('share round-trip js', back && back.js === tricky.js)
check('decode bad hash returns null', decodeShare('#code=!!!not-base64!!!') === null)
check('decode empty returns null', decodeShare('') === null)

check('combine captures console.warn', doc.includes('playground-warn'))
check('combine captures console.error', doc.includes('playground-error'))

// New lib helpers
check('previewWidth desktop is null (full width)', previewWidth('desktop') === null)
check('previewWidth tablet is 768', previewWidth('tablet') === 768)
check('previewWidth mobile is 390', previewWidth('mobile') === 390)
check('previewWidth unknown is null', previewWidth('wide') === null)
check('countLinesChars counts lines', countLinesChars('a\nb\nc').lines === 3)
check('countLinesChars counts chars', countLinesChars('a\nb').chars === 3)
check('countLinesChars empty is 0/0', countLinesChars('').lines === 0 && countLinesChars('').chars === 0)
check('formatCode indents JS braces', formatCode('js', "if (x) {\nconsole.log(1);\n}").includes('\n  console.log(1);'))
check('formatCode does not change code text', formatCode('js', "if (x) {\nconsole.log(1);\n}").replace(/\s+/g, ' ').includes('if (x) { console.log(1); }'))
check('formatCode indents CSS rules', formatCode('css', 'body {\ncolor: red;\n}').includes('\n  color: red;'))
check('formatCode indents HTML tags', formatCode('html', '<div>\n<p>hi</p>\n</div>').includes('\n  <p>hi</p>'))
check('formatCode empty stays empty', formatCode('js', '') === '')

check('6 templates present', Object.keys(TEMPLATES).length === 6)
check('calculator template present', !!TEMPLATES.calculator)
check('clock template present', !!TEMPLATES.clock)
check('navbar template present', !!TEMPLATES.navbar)
for (const [k, t] of Object.entries(TEMPLATES)) {
  check(`template ${k} has html/css/js`, !!(t.html && t.css && t.js))
  check(`template ${k} combines without error`, combineCode(t).includes(t.html.trim().slice(0, 20)))
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
