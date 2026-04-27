import { useState, useEffect } from 'react'
import { predictionAPI } from '../services/api'
import { API } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { Sparkles, RefreshCw, TrendingUp, Heart, Monitor, Brain, Zap, Coffee } from 'lucide-react'

const PRIORITY_COLORS = { URGENT: '#FF4D94', RECOMMENDED: '#FFB800', WARNING: '#00F5FF', TIP: '#00FFB2' }
const CATEGORY_ICONS = { academic: '🎓', health: '❤️', social: '📱', memory: '🧠', habits: '⏱️' }

function TypewriterText({ text, speed = 18 }) {
  const [displayed, setDisplayed] = useState('')
  useEffect(() => {
    setDisplayed('')
    let i = 0
    const interval = setInterval(() => {
      if (i < text.length) { setDisplayed(text.slice(0, ++i)) } else clearInterval(interval)
    }, speed)
    return () => clearInterval(interval)
  }, [text])
  return <span>{displayed}<span style={{ animation: 'blink 1s step-end infinite', color: '#6C63FF' }}>|</span></span>
}

export default function AIInsights() {
  const [recs, setRecs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [prediction, setPrediction] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [pRes, profileRes] = await Promise.all([
        predictionAPI.getLatest(),
        API.get('/users/profile'),
      ])
      const p = pRes.data.prediction
      setPrediction(p)
      const subjects = profileRes.data.subjects || []
      const avgAttendance = subjects.length ? subjects.reduce((a, s) => a + s.attendance_pct, 0) / subjects.length : 80
      const avgGrade = subjects.length ? subjects.reduce((a, s) => a + s.current_grade, 0) / subjects.length : 70

      const payload = {
        attendance: avgAttendance,
        study_hours: 4,
        assignment_completion: 75,
        social_media_hours: 3,
        sleep_hours: 7,
        mood_avg: 6.5,
        exercise_days: 3,
        predicted_gpa: p?.predicted_gpa || 7,
        burnout_risk: p?.burnout_risk || 40,
        overdue_topics: 3,
      }
      const r = await API.post('/api/recommendations', payload, { baseURL: import.meta.env.VITE_AI_URL || 'http://localhost:8000' }).catch(() =>
        API.get('/analytics/dashboard').then(d => ({ data: { recommendations: generateFallbackRecs(p, avgAttendance) } }))
      )
      setRecs(r.data.recommendations || generateFallbackRecs(p, avgAttendance))
    } catch { setRecs(generateFallbackRecs(null, 80)) } finally { setLoading(false) }
  }

  function generateFallbackRecs(p, attendance) {
    const list = []
    if (attendance < 75) list.push({ priority: 'URGENT', category: 'academic', message: `Your attendance is ${Math.round(attendance)}% — below the 75% minimum. Attend all classes this week.`, gpa_impact: 0.8, action: 'Attend all classes this week' })
    if (p?.burnout_risk > 60) list.push({ priority: 'URGENT', category: 'health', message: `Burnout risk at ${p.burnout_risk}%. Take rest — study quality beats study quantity.`, gpa_impact: 0.5, action: 'Cap study at 6 hours today' })
    list.push({ priority: 'RECOMMENDED', category: 'memory', message: 'You have overdue revision topics. The forgetting curve is erasing your knowledge daily.', gpa_impact: 0.4, action: 'Open Memory Mesh and revise 2 topics' })
    list.push({ priority: 'RECOMMENDED', category: 'health', message: 'Sleep consistency improves memory consolidation. Aim for 7–8 hours at the same time daily.', gpa_impact: 0.3, action: 'Set a consistent 11PM bedtime' })
    list.push({ priority: 'TIP', category: 'habits', message: 'Even 20 minutes of walking daily improves mood and focus by up to 20%.', gpa_impact: 0.2, action: 'Add a 20-min walk to your schedule' })
    return list
  }

  const refresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
    toast.success('Insights refreshed!')
  }

  const displayed = showAll ? recs : recs.slice(0, 5)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: 24, background: 'linear-gradient(135deg, rgba(108,99,255,0.1), rgba(0,245,255,0.05))' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: 'linear-gradient(135deg, #6C63FF, #00F5FF)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, boxShadow: '0 0 20px rgba(108,99,255,0.4)' }}>
              <Sparkles size={24} color="white" />
            </div>
            <div>
              <h2 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 22, margin: '0 0 4px', color: '#F0EEFF' }}>AI Insights Engine</h2>
              <p style={{ fontSize: 13, color: '#8B88CC', margin: 0 }}>Personalized recommendations based on your behavioral data</p>
            </div>
          </div>
          <button onClick={refresh} className="neon-btn" style={{ padding: '9px 18px', display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }} disabled={refreshing}>
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
            Refresh
          </button>
        </div>
        {prediction && (
          <div style={{ display: 'flex', gap: 20, marginTop: 16 }}>
            {[['Predicted GPA', `${prediction.predicted_gpa?.toFixed(1)}/10`, '#6C63FF'], ['Burnout Risk', `${prediction.burnout_risk}%`, '#FF4D94'], ['Confidence', `${prediction.confidence_score}%`, '#00FFB2']].map(([l,v,c]) => (
              <div key={l} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: '10px 16px', border: `1px solid ${c}22` }}>
                <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 3 }}>{l}</div>
                <div style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, color: c }}>{v}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recommendations */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loading ? [...Array(4)].map((_, i) => <div key={i} className="shimmer" style={{ height: 100, borderRadius: 16 }} />) : (
          displayed.map((rec, idx) => {
            const color = PRIORITY_COLORS[rec.priority] || '#8B88CC'
            return (
              <div key={idx} className="glass-card" style={{ padding: 20, borderLeft: `3px solid ${color}`, transition: 'all 0.3s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ background: `${color}18`, color, border: `1px solid ${color}44`, borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>{rec.priority}</span>
                      <span style={{ fontSize: 13 }}>{CATEGORY_ICONS[rec.category] || '💡'}</span>
                      <span style={{ fontSize: 12, color: '#8B88CC', textTransform: 'capitalize' }}>{rec.category}</span>
                    </div>
                    <p style={{ fontSize: 14, color: '#F0EEFF', lineHeight: 1.6, margin: '0 0 10px' }}>
                      {idx === 0 && !loading ? <TypewriterText text={rec.message} /> : rec.message}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, color: '#8B88CC' }}>Action:</span>
                      <span style={{ fontSize: 12, color: '#00F5FF', fontWeight: 600 }}>{rec.action}</span>
                    </div>
                  </div>
                  {rec.gpa_impact > 0 && (
                    <div style={{ background: 'rgba(0,255,178,0.08)', border: '1px solid rgba(0,255,178,0.2)', borderRadius: 10, padding: '8px 12px', textAlign: 'center', flexShrink: 0 }}>
                      <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 2 }}>GPA Impact</div>
                      <div style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, color: '#00FFB2' }}>+{rec.gpa_impact}</div>
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
        {!loading && recs.length > 5 && (
          <button onClick={() => setShowAll(!showAll)} style={{ background: 'none', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '12px', color: '#6C63FF', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            {showAll ? 'Show Less ↑' : `View All ${recs.length} Insights ↓`}
          </button>
        )}
      </div>
      <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
