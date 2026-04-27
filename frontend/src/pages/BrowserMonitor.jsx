import { useState, useEffect, useRef } from 'react'
import { monitoringAPI } from '../services/api'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Monitor, Activity, Laptop, Globe, History, ArrowLeftRight, PlayCircle, Bot, Search } from 'lucide-react'
import toast from 'react-hot-toast'

function fmtTime(ts) {
  if (!ts) return '--'
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return '--'
  }
}

function compactUrl(url = '') {
  if (!url) return '--'
  return url.length > 60 ? `${url.slice(0, 57)}...` : url
}

const ALLOWED_BROWSER_APPS = [
  { id: 'chatgpt-home', label: 'ChatGPT', url: 'https://chatgpt.com/', accent: '#00FFB2', icon: Bot },
  { id: 'youtube-home', label: 'YouTube', url: 'https://www.youtube.com/', accent: '#FF4D94', icon: PlayCircle },
  { id: 'google-home', label: 'Google', url: 'https://www.google.com/?zx=1777261578202', accent: '#00F5FF', icon: Search },
]

export default function BrowserMonitor() {
  const awayTickIntervalRef = useRef(null)
  const suppressAllowedSwitchRef = useRef({ armed: false, armedAt: 0, targetUrl: '' })
  const suppressDisarmTimerRef = useRef(null)

  const [status, setStatus] = useState('inactive')
  const [realtime, setRealtime] = useState(null)
  const [recordingBlink, setRecordingBlink] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tabs] = useState(ALLOWED_BROWSER_APPS)
  const [activeTabId, setActiveTabId] = useState(ALLOWED_BROWSER_APPS[0].id)

  const clearAwayTimers = () => {
    if (awayTickIntervalRef.current) {
      clearInterval(awayTickIntervalRef.current)
      awayTickIntervalRef.current = null
    }
  }

  const clearSuppressDisarmTimer = () => {
    if (suppressDisarmTimerRef.current) {
      clearTimeout(suppressDisarmTimerRef.current)
      suppressDisarmTimerRef.current = null
    }
  }

  useEffect(() => {
    loadAll()
    const poll = setInterval(loadAll, 5000)
    return () => clearInterval(poll)
  }, [])

  useEffect(() => {
    const onVisibilityChange = async () => {
      if (status !== 'active') return

      if (document.hidden) {
        const suppression = suppressAllowedSwitchRef.current
        const suppressionAlive = suppression.armed && (Date.now() - suppression.armedAt) < 20 * 1000

        if (suppressionAlive) {
          try {
            await monitoringAPI.logTabSwitch({
              category: 'allowed_workspace_tab',
              from_url: window.location.href,
              to_url: suppression.targetUrl || 'https://chatgpt.com/',
              source: 'one-place-browser',
            })
          } catch {
            // Ignore telemetry errors for allowed target transition.
          }

          suppressAllowedSwitchRef.current = { armed: false, armedAt: 0, targetUrl: '' }
          clearSuppressDisarmTimer()
          clearAwayTimers()
          return
        }

        document.title = 'REC • Monitoring Active'

        setRecordingBlink(true)

        try {
          await monitoringAPI.logTabSwitch({
            category: 'visibility_hidden',
            from_url: window.location.href,
            to_url: 'hidden-tab',
            source: 'web-client',
          })
        } catch {
          // Ignore transient telemetry errors.
        }
      } else {
        setRecordingBlink(false)
        document.title = 'Digital Twin 2.0'

        suppressAllowedSwitchRef.current = { armed: false, armedAt: 0, targetUrl: '' }
        clearSuppressDisarmTimer()
        clearAwayTimers()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      clearAwayTimers()
      clearSuppressDisarmTimer()
    }
  }, [status])

  async function loadAll() {
    try {
      const { data: statusRes } = await monitoringAPI.getStatus()
      setStatus(statusRes.status || 'inactive')
      if (statusRes.status === 'active' || statusRes.status === 'ended') {
        const { data: rt } = await monitoringAPI.getRealtime(180)
        setRealtime(rt)
      } else {
        setRealtime(null)
      }
    } catch {
      toast.error('Unable to load monitoring data')
    } finally {
      setLoading(false)
    }
  }

  const startSession = async () => {
    try {
      await monitoringAPI.startRequest('Focused Study')
      toast.success('Session started. Monitoring is now active.')
      await loadAll()
    } catch {
      toast.error('Failed to start session')
    }
  }

  const stopSession = async () => {
    try {
      await monitoringAPI.stop()
      clearAwayTimers()
      toast.success('Monitoring stopped')
      await loadAll()
    } catch {
      toast.error('Failed to stop monitoring')
    }
  }

  const activeTab = tabs.find((tab) => tab.id === activeTabId) || tabs[0]

  const openAllowedApp = async (nextTabId) => {
    const nextTab = tabs.find((tab) => tab.id === nextTabId)
    if (!nextTab) return

    setActiveTabId(nextTab.id)

    suppressAllowedSwitchRef.current = status === 'active'
      ? { armed: true, armedAt: Date.now(), targetUrl: nextTab.url }
      : { armed: false, armedAt: 0, targetUrl: '' }

    clearSuppressDisarmTimer()
    if (status === 'active') {
      suppressDisarmTimerRef.current = setTimeout(() => {
        suppressAllowedSwitchRef.current = { armed: false, armedAt: 0, targetUrl: '' }
      }, 20000)
    }

    const openedWindow = window.open(nextTab.url, '_blank', 'noopener,noreferrer')
    if (!openedWindow) {
      suppressAllowedSwitchRef.current = { armed: false, armedAt: 0, targetUrl: '' }
      clearSuppressDisarmTimer()
      toast.error('Browser blocked opening new tab. Please allow pop-ups for this site.')
      return
    }

    toast.success(`${nextTab.label} opened in browser.`)

    // Hidden-tab tracking is skipped on the next actual tab hide after allowed icon launch.
  }

  const deleteAllHistory = async () => {
    try {
      const { data } = await monitoringAPI.deleteHistory()
      toast.success(`Deleted ${data.deleted || 0} monitoring events`)
      await loadAll()
    } catch {
      toast.error('Failed to delete history')
    }
  }

  const deleteTabSwitchHistory = async () => {
    try {
      const { data } = await monitoringAPI.deleteTabSwitches()
      toast.success(`Deleted ${data.deleted || 0} tab switch events`)
      await loadAll()
    } catch {
      toast.error('Failed to delete tab switch history')
    }
  }

  const deleteWindowHistory = async () => {
    try {
      const { data } = await monitoringAPI.deleteWindowsHistory()
      toast.success(`Deleted ${data.deleted || 0} window events`)
      await loadAll()
    } catch {
      toast.error('Failed to delete window history')
    }
  }

  const timelineSeries = realtime?.timelineSeries || []
  const domainActivity = realtime?.domainActivity || []
  const windowActivity = realtime?.windowActivity || []
  const tabSwitchDetails = realtime?.tabSwitchDetails || []
  const history = realtime?.history || []

  const mergedDomainRows = [
    ...domainActivity.map((d) => ({
      id: `browser-${d.id}`,
      domain: d.domain,
      url: d.url,
      title: d.title,
      time: d.time,
      isStudyRelated: d.isStudyRelated,
    })),
    ...tabSwitchDetails.map((t) => ({
      id: `switch-${t.id}`,
      domain: t.toDomain,
      url: t.toUrl,
      title: 'tab-switch',
      time: t.time,
      isStudyRelated: true,
    })),
  ]
    .filter((x) => (x.domain || x.url))
    .filter((x) => !(String(x.domain || '').toLowerCase().includes('localhost') || String(x.url || '').toLowerCase().includes('localhost')))
    .sort((a, b) => new Date(b.time) - new Date(a.time))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 24, background: status === 'active' ? 'linear-gradient(135deg, rgba(0,255,178,0.06), rgba(0,245,255,0.04))' : undefined, border: status === 'active' ? '1px solid rgba(0,255,178,0.2)' : undefined }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: status === 'active' ? 'rgba(0,255,178,0.15)' : 'rgba(108,99,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${status === 'active' ? 'rgba(0,255,178,0.3)' : 'rgba(108,99,255,0.2)'}`, ...(status === 'active' && { animation: 'pulse 2s infinite' }) }}>
              <Monitor size={22} color={status === 'active' ? '#00FFB2' : '#6C63FF'} />
            </div>
            <div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 4px', color: '#F0EEFF' }}>{status === 'active' ? 'Monitoring Active' : 'Start Study Session'}</h3>
              {status === 'active' ? (
                <div style={{ display: 'flex', gap: 14, alignItems: 'center', color: '#8B88CC', fontSize: 13, flexWrap: 'wrap' }}>
                  <span>Tab switches: <strong style={{ color: '#FFB800' }}>{realtime?.metrics?.tabSwitches || 0}</strong></span>
                  <span>Distractions: <strong style={{ color: '#FF4D94' }}>{realtime?.metrics?.distractionsCount || 0}</strong></span>
                  <span>Browser events: <strong style={{ color: '#00F5FF' }}>{realtime?.metrics?.browserEvents || 0}</strong></span>
                  <span>Window events: <strong style={{ color: '#00FFB2' }}>{realtime?.metrics?.windowEvents || 0}</strong></span>
                </div>
              ) : (
                <p style={{ color: '#8B88CC', margin: 0, fontSize: 13 }}>Click Start Session to begin monitoring instantly.</p>
              )}
            </div>
          </div>
          {status !== 'active' ? (
            <button onClick={startSession} className="neon-btn" style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 8 }}><Activity size={16} /> Start Session</button>
          ) : (
            <button onClick={stopSession} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,77,148,0.1)', border: '1px solid rgba(255,77,148,0.3)', borderRadius: 10, padding: '12px 24px', color: '#FF4D94', cursor: 'pointer', fontWeight: 700 }}>Stop Monitoring</button>
          )}
        </div>
        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={deleteAllHistory} style={{ background: 'rgba(255,77,148,0.1)', border: '1px solid rgba(255,77,148,0.3)', borderRadius: 8, padding: '8px 12px', color: '#FF4D94', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>Delete Full History</button>
          <button onClick={deleteTabSwitchHistory} style={{ background: 'rgba(255,184,0,0.1)', border: '1px solid rgba(255,184,0,0.3)', borderRadius: 8, padding: '8px 12px', color: '#FFB800', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>Delete Tab Switch History</button>
          <button onClick={deleteWindowHistory} style={{ background: 'rgba(0,255,178,0.1)', border: '1px solid rgba(0,255,178,0.3)', borderRadius: 8, padding: '8px 12px', color: '#00FFB2', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>Delete Window History</button>
        </div>

        <div style={{ marginTop: 14, padding: 12, background: 'rgba(0,245,255,0.06)', border: '1px solid rgba(0,245,255,0.2)', borderRadius: 10 }}>
          <div style={{ color: '#00F5FF', fontSize: 12, fontWeight: 700, marginBottom: 8 }}>One-Place Browser</div>
          <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {ALLOWED_BROWSER_APPS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTabId === tab.id
              return (
              <button
                key={tab.id}
                onClick={() => openAllowedApp(tab.id)}
                style={{
                  borderRadius: 12,
                  padding: '8px 12px',
                  fontSize: 12,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  border: `1px solid ${isActive ? `${tab.accent}88` : 'rgba(255,255,255,0.1)'}`,
                  background: isActive ? `${tab.accent}22` : 'transparent',
                  color: isActive ? tab.accent : '#8B88CC',
                }}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            )})}
          </div>

          <div style={{ marginTop: 8, color: '#8B88CC', fontSize: 11 }}>
            Only allowed sites: YouTube, ChatGPT, Google. Clicking an icon opens it directly in browser.
          </div>
        </div>
      </div>

      {recordingBlink && status === 'active' && (
        <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 1000, background: 'rgba(255,77,148,0.15)', border: '1px solid rgba(255,77,148,0.4)', borderRadius: 999, padding: '8px 14px', color: '#FF4D94', fontWeight: 700, fontSize: 12, animation: 'blink 1s infinite' }}>
          REC • Monitoring
        </div>
      )}

      {status === 'active' && (
        <div style={{ position: 'fixed', left: 18, bottom: 18, zIndex: 1000, padding: '8px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', gap: 8, backdropFilter: 'blur(10px)' }}>
          <div style={{ width: 42, height: 42, borderRadius: 8, border: '2px solid #111', background: '#f5f5f5', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 22, height: 22, borderRadius: '50%', background: '#F51414', animation: recordingBlink ? 'blink 1s infinite' : 'none' }} />
          </div>
          <div style={{ width: 42, height: 42, borderRadius: 8, border: '2px solid #111', background: '#f5f5f5', display: 'grid', placeItems: 'center', color: '#111', fontWeight: 900 }}>
            ▶
          </div>
          <div style={{ width: 42, height: 42, borderRadius: 8, border: '2px solid #111', background: '#f5f5f5', display: 'grid', placeItems: 'center', color: '#111', fontWeight: 900 }}>
            ⏸
          </div>
          <div style={{ width: 42, height: 42, borderRadius: 8, border: '2px solid #111', background: '#f5f5f5', display: 'grid', placeItems: 'center', color: '#111', fontWeight: 900 }}>
            ■
          </div>
        </div>
      )}

      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Advanced Study Behavior Timeline</h3>
        {loading ? <div className="shimmer" style={{ height: 260, borderRadius: 8 }} /> : (
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={timelineSeries} margin={{ left: -20, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="minute" tick={{ fill: '#4A4870', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
              <Bar dataKey="browserEvents" name="Browser" fill="#00F5FF" radius={[3, 3, 0, 0]} />
              <Bar dataKey="windowEvents" name="Windows" fill="#00FFB2" radius={[3, 3, 0, 0]} />
              <Line type="monotone" dataKey="tabSwitches" name="Tab Switches" stroke="#FFB800" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="distractions" name="Distractions" stroke="#FF4D94" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 12px', color: '#F0EEFF', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Globe size={16} /> Browser Domains (Live)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflow: 'auto' }}>
            {mergedDomainRows.length === 0 && <div style={{ color: '#8B88CC', fontSize: 13 }}>No external domains detected yet</div>}
            {mergedDomainRows.map((item) => (
              <div key={item.id} style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, borderLeft: `3px solid ${item.isStudyRelated ? '#00FFB2' : '#FF4D94'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ color: '#F0EEFF', fontSize: 13 }}>{item.domain || 'unknown-domain'}</span>
                  <span style={{ color: '#8B88CC', fontSize: 11 }}>{fmtTime(item.time)}</span>
                </div>
                <div style={{ color: '#8B88CC', fontSize: 11, marginTop: 4 }}>{compactUrl(item.url)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 12px', color: '#F0EEFF', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Laptop size={16} /> Windows Monitoring
          </h3>
          <p style={{ color: '#8B88CC', fontSize: 12, margin: '0 0 10px' }}>
            If no data appears, run: powershell -ExecutionPolicy Bypass -File backend/tools/windows-monitor-agent.ps1 -JwtToken "&lt;ACCESS_TOKEN&gt;"
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflow: 'auto' }}>
            {windowActivity.length === 0 ? (
              <div style={{ color: '#8B88CC', fontSize: 13 }}>No window events received yet.</div>
            ) : (
              windowActivity.map((item) => (
                <div key={item.id} style={{ background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: 8, borderLeft: `3px solid ${item.isStudyRelated ? '#00FFB2' : '#FF4D94'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ color: '#F0EEFF', fontSize: 13 }}>{item.appName}</span>
                    <span style={{ color: '#8B88CC', fontSize: 11 }}>{fmtTime(item.time)}</span>
                  </div>
                  <div style={{ color: '#8B88CC', fontSize: 11, marginTop: 4 }}>{item.windowTitle || 'No title'}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 12px', color: '#F0EEFF', display: 'flex', alignItems: 'center', gap: 8 }}>
          <ArrowLeftRight size={16} /> Tab Switch Details
        </h3>
        <div style={{ maxHeight: 220, overflow: 'auto' }}>
          {tabSwitchDetails.length === 0 ? (
            <div style={{ color: '#8B88CC', fontSize: 13 }}>No tab switches yet.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>Time</th>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>From</th>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>To</th>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>Domain</th>
                </tr>
              </thead>
              <tbody>
                {tabSwitchDetails.map((row) => (
                  <tr key={row.id} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: '8px 6px', color: '#F0EEFF', fontSize: 12 }}>{fmtTime(row.time)}</td>
                    <td style={{ padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>{compactUrl(row.fromUrl)}</td>
                    <td style={{ padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>{compactUrl(row.toUrl)}</td>
                    <td style={{ padding: '8px 6px', color: '#FFB800', fontSize: 12 }}>{row.toDomain || '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 12px', color: '#F0EEFF', display: 'flex', alignItems: 'center', gap: 8 }}>
          <History size={16} /> Detailed Activity History
        </h3>
        <div style={{ maxHeight: 360, overflow: 'auto' }}>
          {history.length === 0 ? (
            <div style={{ color: '#8B88CC', fontSize: 13 }}>No history yet.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>Time</th>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>Type</th>
                  <th style={{ textAlign: 'left', padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>Target</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => {
                  const d = row.details || {}
                  const target = d.domain || d.url || d.appName || d.toDomain || d.toUrl || d.windowTitle || '--'
                  return (
                    <tr key={row.id} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 6px', color: '#F0EEFF', fontSize: 12 }}>{fmtTime(row.time)}</td>
                      <td style={{ padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>{row.type}</td>
                      <td style={{ padding: '8px 6px', color: '#8B88CC', fontSize: 12 }}>{compactUrl(target)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.6}} @keyframes blink{0%,100%{opacity:1}50%{opacity:0.2}}`}</style>
    </div>
  )
}
