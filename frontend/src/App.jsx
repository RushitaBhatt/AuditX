import { useEffect, useRef, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const CATS = [
  { id: 'seo', name: 'SEO', w: 25 },
  { id: 'performance', name: 'Performance', w: 30 },
  { id: 'accessibility', name: 'Accessibility', w: 25 },
  { id: 'security', name: 'Basic security', w: 20 },
]
const CAT_NAME = Object.fromEntries(CATS.map((c) => [c.id, c.name]))
const STAT = { pass: 'Passed', warning: 'Warning', fail: 'Failed', not_tested: 'Not tested' }
const PILL = { pass: 'st-pass', warning: 'st-warn', fail: 'st-fail', not_tested: 'st-notTested' }
const SEV = { high: 'High', medium: 'Medium', low: 'Low', none: 'None' }
const SEV_RANK = { high: 3, medium: 2, low: 1, none: 0 }
const ORDER = { fail: 0, warning: 1, not_tested: 2, pass: 3 }
const STEPS = [
  ['Validate the target', 'Resolve DNS and confirm the address is public'],
  ['Fetch the page', 'Download the HTML with a timeout and size cap'],
  ['Run Lighthouse', 'Performance measurements through Google PageSpeed Insights'],
  ['Run SEO, accessibility and security checks', 'Rule-based checks on the HTML and response headers'],
  ['Apply scoring rules', 'Weighted points per check, then a weighted average'],
  ['Write explanations', 'Gemini receives verified findings only'],
]

const tone = (s) => (s == null ? 'na' : s >= 90 ? 'good' : s >= 50 ? 'warn' : 'bad')
const grade = (s) => (s == null ? 'Not scored' : s >= 90 ? 'Excellent' : s >= 75 ? 'Good' : s >= 50 ? 'Needs work' : 'Poor')
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
const fmtFull = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const fmtDate = (iso) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' })

function loadHistory() {
  try { return JSON.parse(localStorage.getItem('auditx-history-v2')) || [] } catch { return [] }
}

function Ring({ score, size, sw }) {
  const r = (size - sw) / 2, c = 2 * Math.PI * r, h = size / 2
  const val = score ?? 0
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Score ${score ?? 'not available'} out of 100`}>
      <circle cx={h} cy={h} r={r} fill="none" style={{ stroke: 'var(--surface-2)' }} strokeWidth={sw} />
      <circle className="ring-arc" cx={h} cy={h} r={r} fill="none" style={{ stroke: `var(--${tone(score)})`, '--c': c }}
        strokeWidth={sw} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - val / 100)} transform={`rotate(-90 ${h} ${h})`} />
      <text x={h} y={h + 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.round(size * 0.3)}>{score ?? 'N/A'}</text>
    </svg>
  )
}

const Pill = ({ status }) => <span className={`pill ${PILL[status]}`}>{STAT[status]}</span>

function MiniRow({ name, s }) {
  return (
    <div className="mini-row">
      <div><span>{name}</span><b>{s}</b></div>
      <div className="track"><div className="fill" style={{ width: `${s}%`, background: `var(--${tone(s)})` }} /></div>
    </div>
  )
}

function analyse(report) {
  const f = report.findings
  const counts = { fail: 0, warning: 0, pass: 0, not_tested: 0 }
  f.forEach((x) => { counts[x.status]++ })
  const priority = f.filter((x) => x.status === 'fail' || x.status === 'warning')
    .sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (SEV_RANK[b.severity] - SEV_RANK[a.severity])).slice(0, 5)
  const cats = CATS.map((c) => {
    const own = f.filter((x) => x.category === c.id)
    return { ...c, score: report.scores[c.id], total: own.length, tested: own.filter((x) => x.status !== 'not_tested').length }
  })
  return { counts, priority, cats }
}

/* ---------------- views ---------------- */
function Home({ onScan, error, setError }) {
  const [url, setUrl] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (!url.trim()) { setError('Enter a website address to audit.'); return }
    onScan(url.trim())
  }
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Website audit and analysis</p>
          <h1>Find out what is holding your website back.</h1>
          <p className="lead">Paste a public address. AuditX measures SEO, speed, accessibility and basic security, scores each with fixed rules, then explains every issue in plain language.</p>
          <form className="urlbox" onSubmit={submit} noValidate>
            <label className="sr" htmlFor="url">Website address</label>
            <input id="url" type="text" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck="false"
              placeholder="https://your-website.com" value={url} aria-invalid={error ? 'true' : 'false'}
              onChange={(e) => { setUrl(e.target.value); setError('') }} />
            <button className="btn primary" type="submit">Run audit</button>
          </form>
          <p className="err" role="alert">{error}</p>
          <div className="examples">
            <span>Try an example</span>
            {['wikipedia.org', 'python.org', 'example.com'].map((s) => (
              <button key={s} type="button" className="chip" onClick={() => onScan(s)}>{s}</button>
            ))}
          </div>
          <p className="hint">Type localhost to see how AuditX refuses private addresses.</p>
        </div>
        <aside className="card sample" aria-label="Sample result">
          <div className="sample-top"><span>Sample result &middot; brightleaf-bakery.in</span><span className="tag">Example</span></div>
          <div className="sample-body">
            <Ring score={73} size={132} sw={12} />
            <div className="mini"><MiniRow name="SEO" s={82} /><MiniRow name="Performance" s={61} /><MiniRow name="Accessibility" s={79} /><MiniRow name="Security" s={70} /></div>
          </div>
          <div className="sample-fix">
            <div><span className="pill st-fail">Failed</span> <b>Largest Contentful Paint is 4.6 s</b></div>
            <p className="muted sm">Fix first. The hero image is the slowest element. Compress it and preload it.</p>
          </div>
        </aside>
      </section>
      <section className="principle" aria-label="How AuditX works">
        <div className="pr-item"><h3>Measure with tools</h3><p className="muted">Lighthouse, HTML parsing and response headers supply the evidence for every finding.</p></div>
        <div className="pr-item"><h3>Score with transparent rules</h3><p className="muted">Weighted points per check. The same evidence gives the same score every time.</p></div>
        <div className="pr-item"><h3>Explain with AI</h3><p className="muted">Gemini explains verified findings. It never changes a measurement or a score.</p></div>
      </section>
      <h2 className="section-h">What AuditX checks</h2>
      <div className="mods">
        {[
          ['SEO', 25, ['Page title length', 'Meta description', 'Single H1 heading', 'Canonical link, robots.txt, sitemap']],
          ['Performance', 30, ['Lighthouse performance score', 'Largest Contentful Paint', 'Total Blocking Time', 'Layout shift and Speed Index']],
          ['Accessibility', 25, ['Page language', 'Image alt text', 'Form labels', 'Mobile viewport']],
          ['Basic security', 20, ['HTTPS', 'HSTS and CSP headers', 'Clickjacking protection', 'Mixed content']],
        ].map(([name, w, list]) => (
          <div key={name} className="card mod">
            <span className="count">{w}% of score</span><h3>{name}</h3>
            <ul>{list.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
    </>
  )
}

function Scanning({ host, step, onCancel }) {
  const pct = Math.round((100 * step) / STEPS.length)
  const log = STEPS.slice(0, step + 1).map((s) => `${step > STEPS.indexOf(s) ? 'done' : 'running'}: ${s[0].toLowerCase()}`)
  return (
    <div className="card scan-card">
      <div><p className="eyebrow">Audit in progress</p><h1>{host}</h1></div>
      <div className="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}><div style={{ width: `${pct}%` }} /></div>
      <ol className="steps">
        {STEPS.map((st, i) => (
          <li key={st[0]} className={`step ${i < step ? 'done' : i === step ? 'active' : ''}`}>
            <span className="step-ic">
              {i < step ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.2l2.8 2.8L16 9.5" /></svg>
                : i === step ? <span className="spin" /> : <span className="dot" />}
            </span>
            <div><b>{st[0]}</b><span className="sm">{st[1]}</span></div>
          </li>
        ))}
      </ol>
      <div className="logbox mono" aria-label="Scan log">{log.map((l) => <div key={l}>{l}</div>)}</div>
      <p className="muted sm">Lighthouse can take up to a minute on slow sites.</p>
      <div><button className="btn" onClick={onCancel}>Cancel</button></div>
    </div>
  )
}

function Finding({ f, open, onToggle, onCopy }) {
  return (
    <article className="finding" id={`f-${f.id}`}>
      <button className="f-head" onClick={onToggle} aria-expanded={open} aria-controls={`fb-${f.id}`}>
        <Pill status={f.status} />
        <span className="f-title">{f.title}</span>
        <span className="f-meta">{CAT_NAME[f.category]} &middot; {SEV[f.severity]}</span>
        <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div className="f-body" id={`fb-${f.id}`} hidden={!open}>
        <div className="f-sec"><h4>What we measured</h4><div className="ev"><code>{f.evidence || 'No evidence recorded'}</code></div></div>
        {f.status === 'not_tested' && <p className="muted sm">This check could not run, so it is left out of the score.</p>}
        {(f.status === 'fail' || f.status === 'warning') && (
          <div className="fix">
            <div className="fix-h"><h4 style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--muted)', fontFamily: 'Inter,system-ui,sans-serif', fontWeight: 600 }}>Suggested fix</h4>
              <button className="btn sm" onClick={() => onCopy(f.fix)}>Copy</button></div>
            <pre><code>{f.fix}</code></pre>
          </div>
        )}
        {f.status === 'pass' && <p className="muted sm">No action needed.</p>}
      </div>
    </article>
  )
}

function Results({ report, onRescan, onReport }) {
  const { counts, priority, cats } = analyse(report)
  const [cat, setCat] = useState('all')
  const [st, setSt] = useState('all')
  const [openIds, setOpenIds] = useState({})
  const [toast, setToast] = useState('')
  const findings = report.findings.map((f, i) => ({ ...f, id: String(i) }))
  const sorted = [...findings].sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (SEV_RANK[b.severity] - SEV_RANK[a.severity]))
  const list = sorted.filter((f) => (cat === 'all' || f.category === cat) && (st === 'all' || f.status === st))
  const show = (m) => { setToast(m); setTimeout(() => setToast(''), 2200) }
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); show('Copied to clipboard') } catch { show('Could not copy. Select the text instead.') } }
  const jump = (title) => {
    const f = findings.find((x) => x.title === title && x.status !== 'pass')
    if (!f) return
    setCat('all'); setSt('all'); setOpenIds((o) => ({ ...o, [f.id]: true }))
    setTimeout(() => document.getElementById(`f-${f.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const aiGemini = report.ai.source === 'gemini'
  return (
    <>
      <div className="rh">
        <div>
          <p className="eyebrow">Audit result</p><h1>{hostOf(report.url)}</h1>
          <div className="meta"><span>{fmtFull(report.ts)}</span><span>&middot;</span><span className="tag">Live audit</span></div>
        </div>
        <div className="actions"><button className="btn" onClick={onRescan}>Run again</button><button className="btn primary" onClick={onReport}>View report</button></div>
      </div>
      <div className="res-grid">
        <div className="card score-card">
          <div><Ring score={report.overall} size={170} sw={14} /></div>
          <div><div className="grade" style={{ color: `var(--${tone(report.overall)})` }}>{grade(report.overall)}</div><p className="muted sm">Weighted from four categories</p></div>
          <div className="counts">
            <div className="cnt"><b style={{ color: 'var(--bad)' }}>{counts.fail}</b><span>Failed</span></div>
            <div className="cnt"><b style={{ color: 'var(--warn)' }}>{counts.warning}</b><span>Warnings</span></div>
            <div className="cnt"><b style={{ color: 'var(--good)' }}>{counts.pass}</b><span>Passed</span></div>
            <div className="cnt"><b style={{ color: 'var(--na)' }}>{counts.not_tested}</b><span>Not tested</span></div>
          </div>
        </div>
        <div className="side">
          <div className="card ai-sum">
            <span className="ai-tag">{aiGemini ? 'AI summary · Gemini' : 'Rule-based advice · Gemini not used'}</span>
            <p className="ai-text">{report.ai.text}</p>
            <p className="ai-note">Advisory. Scores and findings come from the audit engine, not from the AI.</p>
          </div>
          <div className="cats">
            {cats.map((c) => (
              <div key={c.id} className="card cat">
                <div className="cat-top"><h3>{c.name}</h3><span className="weight">{c.w}% of total</span></div>
                <div className="cat-score" style={{ color: `var(--${tone(c.score)})` }}>{c.score ?? 'N/A'}<small>/100</small></div>
                <div className="track"><div className="fill" style={{ width: `${c.score ?? 0}%`, background: `var(--${tone(c.score)})` }} /></div>
                <p className="muted sm">{c.tested} of {c.total} checks tested{c.tested < c.total ? ` · ${c.total - c.tested} not tested` : ''}</p>
              </div>
            ))}
          </div>
          <div className="card">
            <h2 style={{ marginBottom: 6 }}>Fix these first</h2>
            <p className="muted sm" style={{ marginBottom: 8 }}>Ranked by status and severity.</p>
            <ol className="prio">
              {priority.length ? priority.map((k, i) => (
                <li key={k.title}><span className="rank">{i + 1}</span>
                  <div className="prio-t"><b>{k.title}</b><span>{CAT_NAME[k.category]} &middot; {SEV[k.severity]} severity &middot; {k.evidence}</span></div>
                  <button className="btn sm" onClick={() => jump(k.title)}>Open</button></li>
              )) : <li><span /><div className="prio-t"><b>Nothing to fix</b></div></li>}
            </ol>
          </div>
        </div>
      </div>
      <h2 className="section-h">All findings</h2>
      <div className="toolbar">
        <div className="tabs" role="group" aria-label="Filter by category">
          {[{ id: 'all', name: 'All categories' }, ...CATS].map((c) => (
            <button key={c.id} className="tab" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>
          ))}
        </div>
        <div className="tabs" role="group" aria-label="Filter by status">
          {[['all', 'All statuses'], ['fail', 'Failed'], ['warning', 'Warnings'], ['pass', 'Passed'], ['not_tested', 'Not tested']].map(([k, label]) => (
            <button key={k} className="tab" aria-pressed={st === k} onClick={() => setSt(k)}>{label}</button>
          ))}
        </div>
        <p className="muted sm">Showing {list.length} of {findings.length} checks</p>
      </div>
      <div className="find-list">
        {list.length ? list.map((f) => <Finding key={f.id} f={f} open={!!openIds[f.id]} onToggle={() => setOpenIds((o) => ({ ...o, [f.id]: !o[f.id] }))} onCopy={copy} />)
          : <div className="card empty">No checks match these filters.</div>}
      </div>
      <div id="toast" className={toast ? 'show' : ''} role="status" aria-live="polite">{toast}</div>
    </>
  )
}

function Trend({ pts }) {
  const W = 560, H = 230, L = 38, R = 18, T = 18, B = 32, m = pts.length
  const x = (i) => (m === 1 ? L + (W - L - R) / 2 : L + ((W - L - R) * i) / (m - 1))
  const y = (v) => T + (H - T - B) * (1 - v / 100)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.score).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Overall score for each audit of this site">
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} style={{ stroke: 'var(--line)' }} strokeWidth="1" />
          <text className="axis" x={L - 8} y={y(v)} textAnchor="end" dominantBaseline="central">{v}</text></g>
      ))}
      {m > 1 && <path d={path} fill="none" style={{ stroke: 'var(--accent)' }} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {pts.map((p, i) => {
        const last = i === m - 1
        return (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.score)} r={last ? 6 : 4} style={{ fill: last ? 'var(--accent)' : 'var(--surface)', stroke: 'var(--accent)' }} strokeWidth="2.5" />
            {last && <text className="val" x={x(i)} y={y(p.score) - 13} textAnchor="middle">{p.score}</text>}
            <text className="axis" x={x(i)} y={H - 10} textAnchor="middle">{fmtDate(p.ts)}</text>
          </g>
        )
      })}
    </svg>
  )
}

function History({ history, onOpen, onNew }) {
  const hosts = [...new Set(history.map((h) => h.host))]
  const [site, setSite] = useState(hosts[0])
  const cur = hosts.includes(site) ? site : hosts[0]
  const rows = history.map((e, i) => ({ e, i })).filter((x) => x.e.host === cur && x.e.overall != null).sort((a, b) => new Date(a.e.ts) - new Date(b.e.ts))
  return (
    <>
      <div className="rh">
        <div><p className="eyebrow">Audit history</p><h1>Score over time</h1><p className="muted" style={{ marginTop: 6 }}>Revisit earlier audits and see whether fixes are paying off. Stored in this browser only.</p></div>
        <div className="actions"><button className="btn primary" onClick={onNew}>New audit</button></div>
      </div>
      {!hosts.length ? <div className="card empty">No audits yet. Run your first audit to see it here.</div> : (
        <>
          <div className="tabs" role="group" aria-label="Choose a site">
            {hosts.map((h) => <button key={h} className="tab" aria-pressed={h === cur} onClick={() => setSite(h)}>{h} <span className="n">{history.filter((e) => e.host === h).length === 1 ? '1 audit' : `${history.filter((e) => e.host === h).length} audits`}</span></button>)}
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h2 style={{ marginBottom: 10 }}>Overall score, {cur}</h2>
            {rows.length > 0 && <div className="chart-wrap"><Trend pts={rows.map((r) => ({ ts: r.e.ts, score: r.e.overall }))} /></div>}
            <div className="tbl-wrap">
              <table>
                <thead><tr><th>Date</th><th className="num">Overall</th><th className="num">SEO</th><th className="num">Perf.</th><th className="num">A11y</th><th className="num">Security</th><th>Change</th><th /></tr></thead>
                <tbody>
                  {[...rows].reverse().map((r) => {
                    const idx = rows.indexOf(r), prev = idx > 0 ? rows[idx - 1].e.overall : null, d = prev === null ? null : r.e.overall - prev
                    return (
                      <tr key={r.i}>
                        <td>{fmtFull(r.e.ts)}</td>
                        <td className="num"><b style={{ color: `var(--${tone(r.e.overall)})` }}>{r.e.overall}</b></td>
                        {CATS.map((c) => <td key={c.id} className="num">{r.e.scores[c.id] ?? 'N/A'}</td>)}
                        <td>{d === null ? <span className="muted">First audit</span> : d > 0 ? <span className="up">+{d}</span> : d < 0 ? <span className="down">{d}</span> : <span className="muted">0</span>}</td>
                        <td><button className="btn sm" onClick={() => onOpen(r.e)}>Open</button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  )
}

function Method() {
  return (
    <>
      <div className="rh"><div><p className="eyebrow">Method</p><h1>How scores are made</h1>
        <p className="muted" style={{ marginTop: 6, maxWidth: '60ch' }}>Every number in an AuditX report can be traced to a measurement and a rule. The AI never touches either.</p></div></div>
      <div className="cols3">
        <div className="card col"><h3>1. Measure</h3><p className="muted">Evidence comes from tools, stored next to each finding.</p>
          <ul><li>HTML parsing for titles, headings, images and forms</li><li>Lighthouse (PageSpeed Insights) for performance</li><li>Response headers for security settings</li><li>A check that cannot run is shown as Not tested, never as passed</li></ul></div>
        <div className="card col"><h3>2. Score</h3><p className="muted">Fixed rules turn each check into points.</p>
          <ul><li>Passed earns 1 point, Warning 0.5, Failed 0</li><li>Category score is the average of its tested checks</li><li>Performance uses the Lighthouse score</li><li>Not tested checks are left out of the maths</li></ul></div>
        <div className="card col"><h3>3. Explain</h3><p className="muted">Gemini receives only verified findings.</p>
          <ul><li>It explains the top issues and how to fix them</li><li>It cannot change a finding or a score</li><li>If Gemini is unavailable, built-in rule-based advice is shown instead</li></ul></div>
      </div>
      <div className="cols2" style={{ marginTop: 14 }}>
        <div className="card"><h2>Category weights</h2>
          <p className="muted sm" style={{ margin: '4px 0 8px' }}>Starting weights chosen for this project. They are not an industry standard.</p>
          {CATS.map((c) => <div key={c.id} className="wrow"><span>{c.name}</span><div className="track" style={{ height: 10 }}><div className="fill" style={{ width: `${c.w * 3}%`, background: 'var(--accent)' }} /></div><b>{c.w}%</b></div>)}
          <code className="formula">category score = 100 x points earned / number of tested checks</code>
          <code className="formula">overall = sum(category score x weight) / sum(weights of tested categories)</code></div>
        <div className="card"><h2>Safe by design</h2>
          <ul className="plain"><li>Private, loopback and link-local addresses are blocked, and every redirect is re-checked</li><li>Timeouts, size limits and a redirect limit on every request</li><li>Passive security checks only. No intrusive scanning</li><li>API keys stay in backend environment variables</li></ul>
          <h2 style={{ marginTop: 20 }}>Known limits</h2>
          <ul className="plain"><li>Audits one page, reading its HTML before JavaScript runs</li><li>Accessibility and security checks are basic, not a full audit</li><li>History is kept in the browser. There is no login or database yet</li><li>AI explanations can be imperfect and should be reviewed</li></ul></div>
      </div>
    </>
  )
}

function Report({ report, onBack }) {
  const { priority, cats, counts } = analyse(report)
  const nt = report.findings.filter((f) => f.status === 'not_tested')
  return (
    <>
      <div className="rh no-print"><div><p className="eyebrow">Report preview</p><h1>Shareable report</h1></div>
        <div className="actions"><button className="btn" onClick={onBack}>Back to results</button><button className="btn primary" onClick={() => window.print()}>Download PDF</button></div></div>
      <article className="paper">
        <div className="paper-head"><div><p className="eyebrow">AuditX website audit</p><h1 style={{ overflowWrap: 'anywhere' }}>{hostOf(report.url)}</h1>
          <p className="muted sm" style={{ marginTop: 4 }}>Scanned {fmtFull(report.ts)} &middot; {report.url}</p></div><Ring score={report.overall} size={120} sw={11} /></div>
        <section><h2>Summary</h2><p className="ai-text">{report.ai.text}</p>
          <p className="muted sm" style={{ marginTop: 6 }}>{report.ai.source === 'gemini' ? 'Explained by Gemini AI.' : 'Rule-based advice. Gemini was not used.'} {counts.fail} failed, {counts.warning} warnings, {counts.pass} passed, {counts.not_tested} not tested.</p></section>
        <section><h2>Category scores</h2><div className="tbl-wrap"><table><thead><tr><th>Category</th><th className="num">Score</th><th className="num">Weight</th><th className="num">Checks tested</th></tr></thead>
          <tbody>{cats.map((c) => <tr key={c.id}><td>{c.name}</td><td className="num"><b>{c.score ?? 'N/A'}</b></td><td className="num">{c.w}%</td><td className="num">{c.tested} of {c.total}</td></tr>)}</tbody></table></div></section>
        <section><h2>Fix these first</h2><div className="tbl-wrap"><table><thead><tr><th>#</th><th>Finding and evidence</th><th>Category</th><th>Severity</th><th>Status</th></tr></thead>
          <tbody>{priority.length ? priority.map((k, i) => <tr key={k.title}><td>{i + 1}</td><td>{k.title}<br /><span className="muted sm">{k.evidence}</span></td><td>{CAT_NAME[k.category]}</td><td>{SEV[k.severity]}</td><td><Pill status={k.status} /></td></tr>)
            : <tr><td colSpan="5">No failed or warning checks.</td></tr>}</tbody></table></div></section>
        <section><h2>Methodology</h2><ul><li>Evidence is collected by tools and rules. AI only explains it.</li><li>Passed earns full points, Warning half, Failed none.</li><li>Weights: SEO 25%, Performance 30%, Accessibility 25%, Basic security 20%. These are starting weights, not an industry standard.</li>
          {nt.length > 0 && <li>Not fully tested: {nt.map((k) => k.title).join('; ')}. Excluded from the score.</li>}</ul></section>
        <section><h2>Limitations</h2><ul><li>This is a single-page scan and may not represent the whole site.</li><li>Automated tools cannot detect every issue.</li><li>Passive security checks do not replace a professional security audit.</li><li>AI explanations are guidance, not guaranteed fixes.</li></ul></section>
      </article>
    </>
  )
}

/* ---------------- app ---------------- */
export default function App() {
  const [view, setView] = useState('home')
  const [report, setReport] = useState(null)
  const [history, setHistory] = useState(loadHistory)
  const [error, setError] = useState('')
  const [scan, setScan] = useState({ host: '', step: 0, raw: '' })
  const ctl = useRef(null)
  const timer = useRef(null)

  useEffect(() => () => { clearInterval(timer.current); ctl.current?.abort() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [view])

  function stopScan() { clearInterval(timer.current); ctl.current?.abort() }

  async function runScan(raw) {
    stopScan()
    setError('')
    const host = hostOf(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`)
    setScan({ host, step: 0, raw })
    setView('scanning')
    timer.current = setInterval(() => setScan((s) => ({ ...s, step: Math.min(s.step + 1, STEPS.length - 1) })), 1800)
    const c = new AbortController()
    ctl.current = c
    try {
      const res = await fetch(`${API}/api/audits`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: raw }), signal: c.signal })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Enter a valid website address.')
      const item = { ...data, ts: new Date().toISOString(), host: hostOf(data.url) }
      const next = [item, ...history].slice(0, 20)
      setHistory(next)
      try { localStorage.setItem('auditx-history-v2', JSON.stringify(next)) } catch { /* storage unavailable */ }
      setReport(item)
      setView('results')
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err instanceof TypeError ? 'Cannot reach the backend. Is it running?' : err.message)
      setView('home')
    } finally {
      clearInterval(timer.current)
    }
  }

  const go = (v) => { if (view === 'scanning') stopScan(); setView(v) }
  const cur = view === 'history' || view === 'method' ? view : 'home'

  return (
    <>
      <header className="bar">
        <div className="wrap barin">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); go('home') }} aria-label="AuditX home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="M7.6 10.7l2.2 2.2 3.8-4.3" /><path d="M16 16l5 5" /></svg>
            AuditX
          </a>
          <nav aria-label="Main">
            {[['home', 'Audit'], ['history', 'History'], ['method', 'Method']].map(([v, label]) => (
              <a key={v} href="#" aria-current={cur === v ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(v) }}>{label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap" id="app">
        {view === 'home' && <Home onScan={runScan} error={error} setError={setError} />}
        {view === 'scanning' && <Scanning host={scan.host} step={scan.step} onCancel={() => { stopScan(); setView('home') }} />}
        {view === 'results' && report && <Results report={report} onRescan={() => runScan(report.url)} onReport={() => setView('report')} />}
        {view === 'report' && report && <Report report={report} onBack={() => setView('results')} />}
        {view === 'history' && <History history={history} onOpen={(e) => { setReport(e); setView('results') }} onNew={() => setView('home')} />}
        {view === 'method' && <Method />}
      </main>
      <footer className="wrap foot"><div><span>AuditX &middot; Major project</span><span>Lighthouse &middot; FastAPI &middot; Gemini</span></div></footer>
    </>
  )
}
