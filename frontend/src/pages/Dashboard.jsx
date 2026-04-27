import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { analyticsAPI, predictionAPI, monitoringAPI, userAPI } from '../services/api'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { TrendingUp, TrendingDown, Minus, RefreshCw, AlertTriangle, CheckCircle, Info, Zap, CalendarClock } from 'lucide-react'
import toast from 'react-hot-toast'

const MEAL_ACTIVITY_NAMES = ['Breakfast', 'Lunch', 'Evening Snacks']
const STUDY_ACTIVITY_NAMES = ['Morning Study', 'Evening Study']

function toNumber(value) {
  const parsed = parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : 0
}

function minutesToHoursText(minutes) {
  return `${(minutes / 60).toFixed(1)}h`
}

function deriveSchedulePlan(schedule = []) {
  const mealMinutes = schedule
    .filter((item) => MEAL_ACTIVITY_NAMES.includes(item.activity_name))
    .reduce((sum, item) => sum + toNumber(item.duration_minutes), 0)

  const studyMinutes = schedule
    .filter((item) => STUDY_ACTIVITY_NAMES.includes(item.activity_name) || item.activity_type === 'study')
    .reduce((sum, item) => sum + toNumber(item.duration_minutes), 0)

  const scheduledTotal = schedule.reduce((sum, item) => sum + toNumber(item.duration_minutes), 0)
  const dinnerMinutes = 60
  const nonStudyMinutes = Math.max(0, scheduledTotal - studyMinutes) + dinnerMinutes

  return {
    mealMinutes,
    dinnerMinutes,
    studyMinutes,
    nonStudyMinutes,
    scheduledTotal: scheduledTotal + dinnerMinutes,
  }
}

function StatCard({ label, value, unit, color, icon, subtitle }) {
  return (
    <div className="stat-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: '#8B88CC', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</span>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>{icon}</div>
      </div>
      <div style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 32, color, lineHeight: 1 }}>{value}<span style={{ fontSize: 14, fontWeight: 500, color: '#8B88CC', marginLeft: 4 }}>{unit}</span></div>
      {subtitle && <div style={{ fontSize: 12, color: '#8B88CC', marginTop: 6 }}>{subtitle}</div>}
    </div>
  )
}

function RiskBadge({ level }) {
  const map = { LOW: ['#00FFB2', '✓ LOW RISK'], MEDIUM: ['#FFB800', '⚠ MEDIUM RISK'], HIGH: ['#FF4D94', '⚡ HIGH RISK'], CRITICAL: ['#FF4D94', '🔥 CRITICAL'] }
  const [color, text] = map[level] || map.MEDIUM
  return <span style={{ background: `${color}18`, color, border: `1px solid ${color}44`, borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>{text}</span>
}

const ALERT_ICONS = { ALERT: <AlertTriangle size={14} />, WARNING: <AlertTriangle size={14} />, SUCCESS: <CheckCircle size={14} />, INFO: <Info size={14} />, ANOMALY: <Zap size={14} /> }
const ALERT_COLORS = { ALERT: '#FF4D94', WARNING: '#FFB800', SUCCESS: '#00FFB2', INFO: '#00F5FF', ANOMALY: '#6C63FF' }

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [trend, setTrend] = useState([])
  const [notifications, setNotifications] = useState([])
  const [schedulePlan, setSchedulePlan] = useState({ mealMinutes: 0, dinnerMinutes: 60, studyMinutes: 0, nonStudyMinutes: 60, scheduledTotal: 60 })
  const [predicting, setPredicting] = useState(false)
  const [monitoringStatus, setMonitoringStatus] = useState('inactive')
  const [monitoringLive, setMonitoringLive] = useState(null)
  const [startingStudy, setStartingStudy] = useState(false)
  const [stoppingStudy, setStoppingStudy] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    loadAll()
    const timer = setInterval(loadMonitoringStatus, 10000)
    return () => clearInterval(timer)
  }, [])

  async function loadAll() {
    try {
      const [dash, trendRes, scheduleRes] = await Promise.all([
        analyticsAPI.getDashboard(),
        analyticsAPI.getPerformanceTrend(30),
        userAPI.getSchedule(),
      ])
      setData(dash.data)
      setSchedulePlan(deriveSchedulePlan(scheduleRes.data.schedule || []))
      const td = trendRes.data
      const merged = td.predictions?.map((p, i) => ({
        date: p.date?.slice(5),
        gpa: p.predicted_gpa,
        burnout: p.burnout_risk,
        mood: td.moods?.[i]?.mood_score,
        focus: td.sessions?.[i]?.avg_focus,
      })) || []
      setTrend(merged)
      // Fetch recent notifications
      const { API } = await import('../context/AuthContext')
      const nRes = await API.get('/notifications?limit=5')
      setNotifications(nRes.data.notifications || [])
      await loadMonitoringStatus()
    } catch (e) { console.error(e) }
  }

  async function loadMonitoringStatus() {
    try {
      const { data: status } = await monitoringAPI.getStatus()
      setMonitoringStatus(status.status || 'inactive')
      if (status.status === 'active' || status.status === 'ended') {
        const { data: realtime } = await monitoringAPI.getRealtime(60)
        setMonitoringLive(realtime)
      } else {
        setMonitoringLive(null)
      }
    } catch (error) {
      console.error('Failed to fetch monitoring status', error)
    }
  }

  const handleStartStudy = async () => {
    setStartingStudy(true)
    try {
      await monitoringAPI.startRequest('Study Session')
      toast.success('Study session started. Check your email for confirmation.')
      await loadMonitoringStatus()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to request study monitoring')
    } finally {
      setStartingStudy(false)
    }
  }

  const handleStopStudy = async () => {
    setStoppingStudy(true)
    try {
      await monitoringAPI.stop()
      toast.success('Session stopped successfully.')
      await loadMonitoringStatus()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to stop monitoring')
    } finally {
      setStoppingStudy(false)
    }
  }

  const handleRecalculate = async () => {
    setPredicting(true)
    try {
      await predictionAPI.generate()
      await loadAll()
      toast.success('Twin recalculated! 🧬')
    } catch { toast.error('AI service unavailable — using fallback') } finally { setPredicting(false) }
  }

  const p = data?.prediction
  const taskSummary = data?.taskSummary || { total: 0, dueToday: 0, pending: 0, upcoming: 0, completed: 0 }
  const gpaColor = !p ? '#8B88CC' : p.predicted_gpa >= 8 ? '#00FFB2' : p.predicted_gpa >= 7 ? '#FFB800' : '#FF4D94'
  const timelineData = (monitoringLive?.timeline || []).map((item) => ({
    minute: item._id?.minute,
    type: item._id?.type,
    count: item.count,
  }))

  if (!data) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16 }}>
      {[...Array(8)].map((_, i) => <div key={i} className="shimmer" style={{ height: 120, borderRadius: 16 }} />)}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 20, border: monitoringStatus === 'active' ? '1px solid rgba(0,255,178,0.35)' : '1px solid rgba(108,99,255,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontFamily: 'Space Grotesk', fontSize: 18, margin: '0 0 8px', color: '#F0EEFF' }}>Study Monitoring Control</h3>
            <p style={{ margin: 0, color: '#8B88CC', fontSize: 13 }}>
              {monitoringStatus === 'active' && 'Monitoring is active. Browser and window events are being tracked in real time.'}
              {monitoringStatus === 'pending_verification' && 'Preparing monitoring session...'}
              {monitoringStatus === 'inactive' && 'Click Start App before you begin your study session.'}
              {monitoringStatus === 'ended' && 'Last monitored session ended. Start again for a new session.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={handleStartStudy}
              disabled={startingStudy || stoppingStudy || monitoringStatus === 'active'}
              className="neon-btn"
              style={{ minWidth: 160 }}
            >
              {startingStudy ? 'Starting...' : 'Start App'}
            </button>
            <button
              onClick={handleStopStudy}
              disabled={stoppingStudy || startingStudy || monitoringStatus !== 'active'}
              style={{
                minWidth: 160,
                background: 'rgba(255,77,148,0.1)',
                border: '1px solid rgba(255,77,148,0.35)',
                borderRadius: 10,
                color: '#FF4D94',
                fontWeight: 700,
                cursor: monitoringStatus === 'active' ? 'pointer' : 'not-allowed',
                padding: '10px 16px',
              }}
            >
              {stoppingStudy ? 'Stopping...' : 'Stop App'}
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontFamily: 'Space Grotesk', fontSize: 18, margin: '0 0 6px', color: '#F0EEFF' }}>24-Hour Plan From My Schedule</h3>
            <p style={{ margin: 0, color: '#8B88CC', fontSize: 13 }}>Shows your daily meal/snack and study time. Dinner is added as 1 hour.</p>
          </div>
          <div style={{ color: '#00F5FF', fontWeight: 700, fontSize: 13 }}>Total planned: {minutesToHoursText(schedulePlan.scheduledTotal)}</div>
        </div>

        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(140px, 1fr))', gap: 10 }}>
          <div style={{ background: 'rgba(255,184,0,0.1)', border: '1px solid rgba(255,184,0,0.25)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 4 }}>Breakfast + Lunch + Snacks</div>
            <div style={{ color: '#FFB800', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 20 }}>{minutesToHoursText(schedulePlan.mealMinutes)}</div>
          </div>
          <div style={{ background: 'rgba(255,140,66,0.1)', border: '1px solid rgba(255,140,66,0.25)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 4 }}>Dinner (Fixed)</div>
            <div style={{ color: '#FF8C42', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 20 }}>{minutesToHoursText(schedulePlan.dinnerMinutes)}</div>
          </div>
          <div style={{ background: 'rgba(0,255,178,0.1)', border: '1px solid rgba(0,255,178,0.25)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 4 }}>Study Time</div>
            <div style={{ color: '#00FFB2', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 20 }}>{minutesToHoursText(schedulePlan.studyMinutes)}</div>
          </div>
          <div style={{ background: 'rgba(108,99,255,0.1)', border: '1px solid rgba(108,99,255,0.25)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 4 }}>Non-Study Time</div>
            <div style={{ color: '#B6B1FF', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 20 }}>{minutesToHoursText(schedulePlan.nonStudyMinutes)}</div>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontFamily: 'Space Grotesk', fontSize: 18, margin: '0 0 6px', color: '#F0EEFF', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarClock size={18} /> Memory Mesh Task Planner
            </h3>
            <p style={{ margin: 0, color: '#8B88CC', fontSize: 13 }}>All scheduled tasks from Memory Mesh appear here and update after check-out.</p>
          </div>
          <button
            onClick={() => navigate('/memory')}
            style={{
              background: 'rgba(108,99,255,0.1)',
              border: '1px solid rgba(108,99,255,0.3)',
              borderRadius: 10,
              color: '#B6B1FF',
              fontWeight: 700,
              cursor: 'pointer',
              padding: '8px 14px',
              fontSize: 13,
            }}
          >
            Open Memory Mesh
          </button>
        </div>

        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(110px, 1fr))', gap: 10 }}>
          {[
            ['Total', taskSummary.total, '#6C63FF'],
            ['Due Today', taskSummary.dueToday, '#00F5FF'],
            ['Pending', taskSummary.pending, '#FF4D94'],
            ['Upcoming', taskSummary.upcoming, '#FFB800'],
            ['Completed', taskSummary.completed, '#00FFB2'],
          ].map(([label, value, color]) => (
            <div key={label} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${color}33`, borderRadius: 10, padding: 12 }}>
              <div style={{ color: '#8B88CC', fontSize: 11, marginBottom: 4 }}>{label}</div>
              <div style={{ color, fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 22 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 1: Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        <StatCard label="Predicted GPA" value={p?.predicted_gpa?.toFixed(1) || '—'} unit="/10" color={gpaColor} icon="🎓" subtitle={`Risk: ${p?.risk_level || 'N/A'}`} />
        <StatCard label="Focus Score" value={data.focusScore || 0} unit="%" color="#00F5FF" icon="🎯" subtitle="Today's average" />
        <StatCard label="Burnout Risk" value={p?.burnout_risk || 0} unit="%" color={p?.burnout_risk > 70 ? '#FF4D94' : p?.burnout_risk > 40 ? '#FFB800' : '#00FFB2'} icon="🔥" subtitle={p?.burnout_risk > 70 ? 'Take a break!' : 'Manageable'} />
        <StatCard label="Trust Score" value={data.trustScore?.score || 80} unit="" color="#6C63FF" icon="🛡️" subtitle={`${data.trustScore?.integrity_streak || 0} day streak`} />
      </div>

      {(monitoringStatus === 'active' || monitoringStatus === 'ended') && (
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', margin: '0 0 14px', color: '#F0EEFF' }}>Real-Time Monitoring Activity</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(120px, 1fr))', gap: 12, marginBottom: 14 }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: 10, borderRadius: 10 }}><div style={{ color: '#8B88CC', fontSize: 12 }}>Tab Switches</div><div style={{ color: '#FFB800', fontWeight: 700 }}>{monitoringLive?.metrics?.tabSwitches || 0}</div></div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: 10, borderRadius: 10 }}><div style={{ color: '#8B88CC', fontSize: 12 }}>Distractions</div><div style={{ color: '#FF4D94', fontWeight: 700 }}>{monitoringLive?.metrics?.distractionsCount || 0}</div></div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: 10, borderRadius: 10 }}><div style={{ color: '#8B88CC', fontSize: 12 }}>Browser Events</div><div style={{ color: '#00F5FF', fontWeight: 700 }}>{monitoringLive?.metrics?.browserEvents || 0}</div></div>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: 10, borderRadius: 10 }}><div style={{ color: '#8B88CC', fontSize: 12 }}>Window Events</div><div style={{ color: '#00FFB2', fontWeight: 700 }}>{monitoringLive?.metrics?.windowEvents || 0}</div></div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timelineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="minute" tick={{ fill: '#4A4870', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
              <Line type="monotone" dataKey="count" stroke="#00F5FF" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Row 2: Twin Panel + Alert Feed */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 16 }}>
        {/* Twin Panel */}
        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
            <div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 8px', color: '#F0EEFF' }}>🧬 Your Digital Twin</h3>
              <RiskBadge level={p?.risk_level || 'MEDIUM'} />
            </div>
            <button onClick={handleRecalculate} className="neon-btn" style={{ padding: '8px 16px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }} disabled={predicting}>
              <RefreshCw size={14} style={{ animation: predicting ? 'spin 1s linear infinite' : 'none' }} />
              {predicting ? 'Recalculating...' : 'Recalculate'}
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 12, marginBottom: 16 }}>
            {[
              ['Predicted GPA', `${p?.predicted_gpa?.toFixed(2) || '—'}/10`, gpaColor],
              ['Burnout Risk', `${p?.burnout_risk || 0}%`, p?.burnout_risk > 70 ? '#FF4D94' : '#FFB800'],
              ['Distraction Impact', `${p?.distraction_impact || 0}%`, '#00F5FF'],
              ['Memory Risk', `${p?.memory_retention_risk || 0}%`, '#6C63FF'],
            ].map(([label, val, color]) => (
              <div key={label} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 14, border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ fontSize: 11, color: '#8B88CC', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
                <div style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 22, color }}>{val}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => navigate('/twin')} style={{ flex: 1, background: 'rgba(108,99,255,0.1)', border: '1px solid rgba(108,99,255,0.3)', borderRadius: 8, padding: '10px', color: '#6C63FF', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>View Full Twin →</button>
            <button onClick={() => navigate('/simulator')} style={{ flex: 1, background: 'rgba(0,245,255,0.08)', border: '1px solid rgba(0,245,255,0.2)', borderRadius: 8, padding: '10px', color: '#00F5FF', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>What-If Sim →</button>
          </div>
        </div>

        {/* Alert Feed */}
        <div className="glass-card" style={{ padding: 20, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Live Alerts</h3>
          <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {notifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: '#4A4870' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>✓</div>
                <div style={{ fontSize: 13 }}>All clear! Your twin is healthy 🧬</div>
              </div>
            ) : notifications.map(n => {
              const color = ALERT_COLORS[n.type] || '#8B88CC'
              return (
                <div key={n.id} style={{ display: 'flex', gap: 10, padding: '10px 12px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, borderLeft: `3px solid ${color}` }}>
                  <span style={{ color, flexShrink: 0, marginTop: 1 }}>{ALERT_ICONS[n.type]}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: '#F0EEFF', lineHeight: 1.4, marginBottom: 3 }}>{n.message}</div>
                    <div style={{ fontSize: 11, color: '#4A4870' }}>{new Date(n.created_at).toLocaleDateString()}</div>
                  </div>
                </div>
              )
            })}
          </div>
          <button onClick={() => navigate('/notifications')} style={{ marginTop: 12, background: 'none', border: 'none', color: '#6C63FF', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>View all →</button>
        </div>
      </div>

      {/* Row 3: Performance Trend */}
      <div className="glass-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: 0, color: '#F0EEFF' }}>Performance Trend</h3>
          <div style={{ display: 'flex', gap: 16, fontSize: 12 }}>
            {[['GPA', '#6C63FF'], ['Burnout', '#FF4D94'], ['Mood', '#FFB800']].map(([label, color]) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 10, height: 3, borderRadius: 2, background: color }} />
                <span style={{ color: '#8B88CC' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
        {trend.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trend} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fill: '#4A4870', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
              <Line type="monotone" dataKey="gpa" stroke="#6C63FF" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="burnout" stroke="#FF4D94" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="mood" stroke="#FFB800" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : <div className="shimmer" style={{ height: 200, borderRadius: 8 }} />}
      </div>

      {/* Row 4: Subject Cards */}
      {data.subjects?.length > 0 && (
        <div>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, marginBottom: 12, color: '#F0EEFF' }}>Academic Subjects</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {data.subjects.map(s => {
              const color = s.attendance_pct < 75 ? '#FF4D94' : s.current_grade < 65 ? '#FFB800' : '#00FFB2'
              return (
                <div key={s.id} className="glass-card-hover" style={{ padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#F0EEFF', marginBottom: 10 }}>{s.subject_name}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[['Grade', `${s.current_grade}%`], ['Attendance', `${s.attendance_pct}%`], ['Assignments', `${s.assignment_completion}%`]].map(([label, val]) => (
                      <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ color: '#8B88CC' }}>{label}</span>
                        <span style={{ fontWeight: 600, color }}>{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
