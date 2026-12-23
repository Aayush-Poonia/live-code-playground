import { useCallback, useEffect, useRef, useState } from 'react'
import { combineCode, decodeShare, encodeShare, TEMPLATES } from './lib.js'

const STORAGE_KEY = 'live-code-playground:snippets:v1'

function loadSnippets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch { return [] }
}

function initialCode() {
  if (typeof window !== 'undefined') {
    const fromUrl = decodeShare(window.location.hash)
    if (fromUrl) return fromUrl
  }
  const t = TEMPLATES.landing
  return { html: t.html, css: t.css, js: t.js }
}

export default function App() {
  const [code, setCode] = useState(initialCode)
  const [activePane, setActivePane] = useState('html') // html | css | js
  const [doc, setDoc] = useState(() => combineCode(initialCode()))
  const [logs, setLogs] = useState([])
  const [snippets, setSnippets] = useState(loadSnippets)
  const [snippetName, setSnippetName] = useState('')
  const [notice, setNotice] = useState('')
  const [consoleOpen, setConsoleOpen] = useState(true)
  const timer = useRef(null)
  const logRef = useRef(null)

  // Debounced live preview
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDoc(combineCode(code)), 400)
    return () => clearTimeout(timer.current)
  }, [code.html, code.css, code.js])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets))
  }, [snippets])

  useEffect(() => {
    const onMsg = (e) => {
      if (!e.data || typeof e.data !== 'object') return
      if (e.data.type === 'playground-log') {
        setLogs((l) => [...l.slice(-49), { kind: 'log', text: String(e.data.message), time: new Date().toLocaleTimeString() }])
      }
      if (e.data.type === 'playground-error') {
        setLogs((l) => [...l.slice(-49), { kind: 'error', text: String(e.data.message), time: new Date().toLocaleTimeString() }])
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [logs])

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3000) }
  const setPart = (part) => (e) => setCode((c) => ({ ...c, [part]: e.target.value }))
  const loadTemplate = (key) => { setCode({ html: TEMPLATES[key].html, css: TEMPLATES[key].css, js: TEMPLATES[key].js }); setLogs([]); flash(`Loaded template: ${TEMPLATES[key].name}`) }

  const run = () => { setDoc(combineCode(code)); setLogs([]); flash('Preview refreshed') }

  const saveSnippet = () => {
    const name = snippetName.trim() || `Snippet ${snippets.length + 1}`
    setSnippets((s) => [{ id: Date.now().toString(36), ...code, name, savedAt: Date.now() }, ...s])
    setSnippetName('')
    flash(`Saved "${name}"`)
  }

  const loadSnippet = (s) => { setCode({ html: s.html, css: s.css, js: s.js }); setLogs([]); flash(`Loaded "${s.name}"`) }
  const deleteSnippet = (id) => setSnippets((s) => s.filter((x) => x.id !== id))

  const copyShareLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}${encodeShare(code)}`
    try { await navigator.clipboard.writeText(url); flash('Share link copied') }
    catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      flash('Share link copied')
    }
  }

  const downloadHtml = () => {
    const blob = new Blob([combineCode(code)], { type: 'text/html' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'playground.html'
    a.click()
    URL.revokeObjectURL(a.href)
    flash('Downloaded playground.html')
  }

  const clearLogs = () => setLogs([])

  const panes = [
    { key: 'html', label: 'HTML' },
    { key: 'css', label: 'CSS' },
    { key: 'js', label: 'JS' },
  ]

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <strong>Live Code Playground</strong>
          <span>HTML, CSS and JS — live in your browser</span>
        </div>
        <div className="actions">
          <button onClick={run}>Run</button>
          <button onClick={copyShareLink}>Copy share link</button>
          <button onClick={downloadHtml}>Download .html</button>
        </div>
      </header>

      {notice && <p className="notice" role="status">{notice}</p>}

      <div className="toolbar">
        <span className="toolbar-label">Templates:</span>
        {Object.entries(TEMPLATES).map(([key, t]) => (
          <button key={key} className="template-btn" onClick={() => loadTemplate(key)}>{t.name}</button>
        ))}
        <span className="toolbar-spacer" />
        <input className="snippet-name" value={snippetName} onChange={(e) => setSnippetName(e.target.value)} placeholder="Snippet name" aria-label="Snippet name" />
        <button onClick={saveSnippet}>Save snippet</button>
      </div>

      <main className="layout">
        <section className="editors" aria-label="Code editors">
          <div className="tabs" role="tablist">
            {panes.map((p) => (
              <button key={p.key} role="tab" aria-selected={activePane === p.key} className={activePane === p.key ? 'active' : ''} onClick={() => setActivePane(p.key)}>{p.label}</button>
            ))}
          </div>
          {panes.map((p) => (
            <textarea
              key={p.key}
              className={`editor ${activePane === p.key ? 'editor-visible' : ''}`}
              value={code[p.key]}
              onChange={setPart(p.key)}
              aria-label={`${p.label} editor`}
              spellCheck={false}
              placeholder={`Write ${p.label} here...`}
            />
          ))}
        </section>

        <section className="preview-col">
          <div className="preview-head">
            <span>Preview</span>
            <button className="small-btn" onClick={() => setConsoleOpen((v) => !v)}>{consoleOpen ? 'Hide console' : 'Show console'}</button>
          </div>
          <iframe title="Live preview" className="preview" sandbox="allow-scripts" srcDoc={doc} />
          {consoleOpen && (
            <div className="console">
              <div className="console-head">
                <span>Console</span>
                <button className="small-btn" onClick={clearLogs}>Clear</button>
              </div>
              <div className="console-body" ref={logRef}>
                {logs.length === 0 ? (
                  <p className="console-empty">console.log() output and errors from your code appear here.</p>
                ) : logs.map((l, i) => (
                  <p key={i} className={`console-line ${l.kind}`}><span className="console-time">{l.time}</span> {l.text}</p>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <section className="saved">
        <h2>Saved snippets <span className="count">{snippets.length}</span></h2>
        {snippets.length === 0 ? (
          <p className="muted">No saved snippets yet. Write some code and click Save snippet — it stays in this browser only.</p>
        ) : (
          <ul className="snippet-list">
            {snippets.map((s) => (
              <li key={s.id}>
                <button className="snippet-load" onClick={() => loadSnippet(s)}>{s.name}</button>
                <span className="muted">{new Date(s.savedAt).toLocaleDateString()}</span>
                <button className="small-btn" onClick={() => deleteSnippet(s.id)}>Delete</button>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">Your code never leaves this browser unless you share a link or download the file. No account, no server.</p>
      </section>
    </div>
  )
}
