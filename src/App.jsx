import { useCallback, useEffect, useRef, useState } from 'react'
import { BLANK_CODE, combineCode, countLinesChars, decodeShare, encodeShare, formatCode, previewWidth, TEMPLATES } from './lib.js'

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
  const [consoleFilter, setConsoleFilter] = useState('all') // all | log | warn | error
  const [autoRun, setAutoRun] = useState(true)
  const [previewSize, setPreviewSize] = useState('desktop') // desktop | tablet | mobile
  const [previewFull, setPreviewFull] = useState(false)
  const [renamingId, setRenamingId] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const timer = useRef(null)
  const logRef = useRef(null)

  const run = useCallback(() => { setDoc(combineCode(code)); setLogs([]) }, [code])
  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3000) }

  // Debounced live preview — only when auto-run is on
  useEffect(() => {
    if (!autoRun) return undefined
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDoc(combineCode(code)), 400)
    return () => clearTimeout(timer.current)
  }, [code.html, code.css, code.js, autoRun])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets))
  }, [snippets])

  useEffect(() => {
    const onMsg = (e) => {
      if (!e.data || typeof e.data !== 'object') return
      const push = (kind) => setLogs((l) => [...l.slice(-49), { kind, text: String(e.data.message), time: new Date().toLocaleTimeString() }])
      if (e.data.type === 'playground-log') push('log')
      if (e.data.type === 'playground-warn') push('warn')
      if (e.data.type === 'playground-error') push('error')
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [logs])

  const setPart = (part) => (e) => setCode((c) => ({ ...c, [part]: e.target.value }))
  const loadTemplate = (key) => { setCode({ html: TEMPLATES[key].html, css: TEMPLATES[key].css, js: TEMPLATES[key].js }); setLogs([]); flash(`Loaded template: ${TEMPLATES[key].name}`) }
  const clearCode = () => { setCode({ ...BLANK_CODE }); setLogs([]); flash('Cleared — blank starter') }
  const formatActive = () => {
    setCode((c) => ({ ...c, [activePane]: formatCode(activePane, c[activePane]) }))
    flash('Formatted ' + activePane.toUpperCase())
  }

  const saveSnippet = useCallback(() => {
    const name = snippetName.trim() || `Snippet ${snippets.length + 1}`
    setSnippets((s) => [{ id: Date.now().toString(36), ...code, name, savedAt: Date.now() }, ...s])
    setSnippetName('')
    flash(`Saved "${name}"`)
  }, [code, snippetName, snippets.length])

  // Keyboard shortcuts in the editors: Ctrl/Cmd+Enter = Run, Ctrl/Cmd+S = save
  const onEditorKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); flash('Preview refreshed') }
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); saveSnippet() }
  }

  const loadSnippet = (s) => { setCode({ html: s.html, css: s.css, js: s.js }); setLogs([]); flash(`Loaded "${s.name}"`) }
  const deleteSnippet = (id) => setSnippets((s) => s.filter((x) => x.id !== id))
  const duplicateSnippet = (s) => {
    const copy = { ...s, id: Date.now().toString(36), name: `${s.name} (copy)`, savedAt: Date.now() }
    setSnippets((list) => [copy, ...list])
    flash(`Duplicated as "${copy.name}"`)
  }
  const startRename = (s) => { setRenamingId(s.id); setRenameValue(s.name) }
  const commitRename = () => {
    const name = renameValue.trim()
    if (!name) { setRenamingId(null); return }
    setSnippets((list) => list.map((x) => (x.id === renamingId ? { ...x, name } : x)))
    setRenamingId(null)
    flash(`Renamed to "${name}"`)
  }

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
  const filteredLogs = consoleFilter === 'all' ? logs : logs.filter((l) => l.kind === consoleFilter)
  const counts = { log: logs.filter((l) => l.kind === 'log').length, warn: logs.filter((l) => l.kind === 'warn').length, error: logs.filter((l) => l.kind === 'error').length }
  const stats = countLinesChars(code[activePane])
  const previewW = previewWidth(previewSize)

  const panes = [
    { key: 'html', label: 'HTML' },
    { key: 'css', label: 'CSS' },
    { key: 'js', label: 'JS' },
  ]
  const sizes = [
    { key: 'desktop', label: 'Desktop' },
    { key: 'tablet', label: 'Tablet' },
    { key: 'mobile', label: 'Mobile' },
  ]

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <strong>Live Code Playground</strong>
          <span>HTML, CSS and JS — live in your browser</span>
        </div>
        <div className="actions">
          <button onClick={() => { run(); flash('Preview refreshed') }}>Run</button>
          <button onClick={copyShareLink}>Copy share link</button>
          <button onClick={downloadHtml}>Download .html</button>
          <button onClick={clearCode}>Clear</button>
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
            <span className="tabs-spacer" />
            <button className="tab-action" onClick={formatActive}>Format</button>
          </div>
          {panes.map((p) => (
            <textarea
              key={p.key}
              className={`editor ${activePane === p.key ? 'editor-visible' : ''}`}
              value={code[p.key]}
              onChange={setPart(p.key)}
              onKeyDown={onEditorKeyDown}
              aria-label={`${p.label} editor`}
              spellCheck={false}
              placeholder={`Write ${p.label} here...`}
            />
          ))}
          <div className="editor-meta">
            <span>{activePane.toUpperCase()}: {stats.lines} lines, {stats.chars} characters</span>
            <span>Ctrl+Enter to run, Ctrl+S to save</span>
          </div>
        </section>

        <section className={`preview-col ${previewFull ? 'preview-fullscreen' : ''}`}>
          <div className="preview-head">
            <span>Preview</span>
            <div className="preview-controls">
              {sizes.map((s) => (
                <button key={s.key} className={previewSize === s.key ? 'size-btn active' : 'size-btn'} onClick={() => setPreviewSize(s.key)} aria-pressed={previewSize === s.key}>{s.label}</button>
              ))}
              <label className="autorun"><input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} /> Auto-run</label>
              <button className="small-btn" onClick={() => setPreviewFull((v) => !v)}>{previewFull ? 'Exit fullscreen' : 'Fullscreen'}</button>
              <button className="small-btn" onClick={() => setConsoleOpen((v) => !v)}>{consoleOpen ? 'Hide console' : 'Show console'}</button>
            </div>
          </div>
          <div className="preview-wrap" style={previewW ? { width: previewW, maxWidth: '100%' } : undefined}>
            <iframe title="Live preview" className="preview" sandbox="allow-scripts allow-forms" srcDoc={doc} />
          </div>
          {consoleOpen && (
            <div className="console">
              <div className="console-head">
                <span>Console <span className="count">{logs.length} logs</span></span>
                <div className="console-filters">
                  {['all', 'log', 'warn', 'error'].map((f) => (
                    <button key={f} className={consoleFilter === f ? 'filter-btn active' : 'filter-btn'} onClick={() => setConsoleFilter(f)}>
                      {f === 'all' ? `All (${logs.length})` : f === 'log' ? `Logs (${counts.log})` : f === 'warn' ? `Warnings (${counts.warn})` : `Errors (${counts.error})`}
                    </button>
                  ))}
                  <button className="small-btn" onClick={clearLogs}>Clear</button>
                </div>
              </div>
              <div className="console-body" ref={logRef}>
                {filteredLogs.length === 0 ? (
                  <p className="console-empty">console.log() output, warnings and errors from your code appear here.</p>
                ) : filteredLogs.map((l, i) => (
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
                {renamingId === s.id ? (
                  <>
                    <input className="rename-input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null) }} aria-label="Rename snippet" autoFocus />
                    <button className="small-btn" onClick={commitRename}>Save</button>
                    <button className="small-btn" onClick={() => setRenamingId(null)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button className="snippet-load" onClick={() => loadSnippet(s)}>{s.name}</button>
                    <span className="muted">{new Date(s.savedAt).toLocaleDateString()}</span>
                    <button className="small-btn" onClick={() => duplicateSnippet(s)}>Duplicate</button>
                    <button className="small-btn" onClick={() => startRename(s)}>Rename</button>
                    <button className="small-btn" onClick={() => deleteSnippet(s.id)}>Delete</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">Your code never leaves this browser unless you share a link or download the file. No account, no server.</p>
      </section>
    </div>
  )
}
