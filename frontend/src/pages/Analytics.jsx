import { useState, useEffect } from 'react'
import { analyticsAPI, socialAPI } from '../services/api'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, ScatterChart, Scatter, ZAxis } from 'recharts'

export default function Analytics() {
  const [trend, setTrend] = useState([])
  const [windows, setWindows] = useState([])
  const [socialData, setSocialData] = useState({ byPlatform: [] })
  const [range, setRange] = useState(30)
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [range])

  async function load() {
    setLoading(true)
    try {
      const [t, w, s] = await Promise.all([
        analyticsAPI.getPerformanceTrend(range),
        analyticsAPI.getProductivityWindows(),
        socialAPI.getAnalytics(range),
      ])
      const td = t.data
      const merged = (td.predictions || []).map((p, i) => ({
        date: p.date?.slice(5),
        gpa: p.predicted_gpa,
        burnout: p.burnout_risk,
        mood: td.moods?.[i]?.mood_score,
        focus: td.sessions?.[i]?.avg_focus,
      }))
      setTrend(merged)
      setWindows(w.data.sessions || [])
      setSocialData(s.data)
    } finally { setLoading(false) }
  }

  const TT = ({ contentStyle, ...props }) => <Tooltip {...props} contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Range selector */}
      <div style={{ display: 'flex', gap: 8 }}>
        {[7, 30, 90].map(d => (
          <button key={d} onClick={() => setRange(d)} style={{ padding: '7px 18px', borderRadius: 8, border: `1px solid ${range === d ? '#6C63FF' : 'rgba(255,255,255,0.1)'}`, background: range === d ? 'rgba(108,99,255,0.15)' : 'transparent', color: range === d ? '#6C63FF' : '#8B88CC', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            {d}d
          </button>
        ))}
      </div>

      {/* Performance Trend */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Performance Trend</h3>
        {loading ? <div className="shimmer" style={{ height: 220, borderRadius: 8 }} /> : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend} margin={{ left: -20, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fill: '#4A4870', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
              <TT />
              <Legend wrapperStyle={{ color: '#8B88CC', fontSize: 12 }} />
              <Line type="monotone" dataKey="gpa" stroke="#6C63FF" strokeWidth={2} dot={false} name="GPA" />
              <Line type="monotone" dataKey="burnout" stroke="#FF4D94" strokeWidth={2} dot={false} name="Burnout%" />
              <Line type="monotone" dataKey="mood" stroke="#FFB800" strokeWidth={2} dot={false} name="Mood" />
              <Line type="monotone" dataKey="focus" stroke="#00FFB2" strokeWidth={2} dot={false} name="Focus%" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Productivity Windows */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 4px', color: '#F0EEFF' }}>Peak Focus Hours</h3>
          <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 16px' }}>Average focus score by hour of day</p>
          {loading ? <div className="shimmer" style={{ height: 180, borderRadius: 8 }} /> : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={windows} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="hour" tick={{ fill: '#4A4870', fontSize: 11 }} tickFormatter={h => `${h}:00`} />
                <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
                <TT formatter={(v) => [`${Math.round(v)}%`, 'Focus']} />
                <Bar dataKey="avg_focus" fill="#6C63FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Social Media by Platform */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 4px', color: '#F0EEFF' }}>Social Media Usage</h3>
          <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 16px' }}>Total minutes in last {range} days</p>
          {loading ? <div className="shimmer" style={{ height: 180, borderRadius: 8 }} /> : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={socialData.byPlatform} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="platform" tick={{ fill: '#4A4870', fontSize: 11 }} />
                <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
                <TT formatter={(v) => [`${Math.round(v / 60)}h ${v % 60}m`, 'Usage']} />
                <Bar dataKey="total" fill="#FF4D94" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Stats summary row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {[
          ['Avg GPA', trend.length ? (trend.reduce((a,t)=>a+(t.gpa||0),0)/trend.length).toFixed(2) : '—', '#6C63FF'],
          ['Avg Focus', trend.length ? `${Math.round(trend.reduce((a,t)=>a+(t.focus||0),0)/trend.length)}%` : '—', '#00FFB2'],
          ['Avg Mood', trend.length ? (trend.reduce((a,t)=>a+(t.mood||0),0)/trend.length).toFixed(1) : '—', '#FFB800'],
          ['Social Platforms', socialData.byPlatform?.length || 0, '#00F5FF'],
        ].map(([label, val, color]) => (
          <div key={label} className="glass-card" style={{ padding: 16, textAlign: 'center' }}>
            <div style={{ fontSize: 26, fontFamily: 'Space Grotesk', fontWeight: 800, color, marginBottom: 4 }}>{val}</div>
            <div style={{ fontSize: 12, color: '#8B88CC' }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
