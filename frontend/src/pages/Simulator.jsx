import { useState, useEffect, useCallback, useRef } from 'react'
import { predictionAPI, monitoringAPI } from '../services/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid, LabelList } from 'recharts'
import toast from 'react-hot-toast'
import { FlaskConical, RotateCcw, TrendingUp, TrendingDown } from 'lucide-react'

const SLIDERS = [
  { key: 'attendance', label: 'Attendance %', min: 0, max: 100, unit: '%', color: '#6C63FF' },
  { key: 'study_hours', label: 'Daily Study Hours', min: 0, max: 16, step: 0.5, unit: 'h', color: '#00F5FF' },
  { key: 'assignment_completion', label: 'Assignment Completion', min: 0, max: 100, unit: '%', color: '#00FFB2' },
  { key: 'social_media_hours', label: 'Social Media Hours/Day', min: 0, max: 12, step: 0.5, unit: 'h', color: '#FF4D94' },
  { key: 'sleep_hours', label: 'Sleep Hours/Night', min: 3, max: 12, step: 0.5, unit: 'h', color: '#FFB800' },
  { key: 'mood_avg', label: 'Avg Mood Level', min: 1, max: 10, step: 0.5, unit: '/10', color: '#6C63FF' },
  { key: 'exercise_days', label: 'Exercise Days/Week', min: 0, max: 7, unit: 'd', color: '#00FFB2' },
]

const DEFAULTS = { attendance: 80, study_hours: 4, assignment_completion: 78, social_media_hours: 2.5, sleep_hours: 7, mood_avg: 6.5, exercise_days: 3 }

function sameValues(a = {}, b = {}) {
  return Object.keys(DEFAULTS).every((k) => Number(a[k]) === Number(b[k]))
}

export default function Simulator() {
  const [values, setValues] = useState(DEFAULTS)
  const [baseValues, setBaseValues] = useState(DEFAULTS)
  const [current, setCurrent] = useState(null)
  const [simResult, setSimResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [applied, setApplied] = useState(false)
  const simTimerRef = useRef(null)

  useEffect(() => {
    Promise.all([predictionAPI.getLatest(), predictionAPI.getSimulationPlan()])
      .then(([latestRes, planRes]) => {
        const latest = latestRes.data.prediction || null
        const planInputs = planRes.data.inputs || DEFAULTS
        const planSimulation = planRes.data.simulation || null

        setCurrent(latest)
        setValues(planInputs)
        setBaseValues(planInputs)
        setSimResult(planSimulation || latest)
        setApplied(Boolean(planSimulation))
      })
      .catch(() => {
        toast.error('Unable to load simulator data')
      })
  }, [])

  const simulate = useCallback(async (vals) => {
    setLoading(true)
    try {
      const r = await predictionAPI.simulate(vals)
      setSimResult(r.data)
      setApplied(false)
    } catch {
      toast.error('Simulation service unavailable. Please retry.')
    } finally { setLoading(false) }
  }, [])

  const handleSlider = (key, val) => {
    const next = { ...values, [key]: parseFloat(val) }
    setValues(next)
    setApplied(false)
    if (simTimerRef.current) clearTimeout(simTimerRef.current)
    simTimerRef.current = setTimeout(() => simulate(next), 300)
  }

  const reset = () => {
    setValues(baseValues)
    simulate(baseValues)
    setApplied(true)
  }

  const applyPlan = async () => {
    try {
      const { data: monitorStatus } = await monitoringAPI.getStatus()
      if (monitorStatus?.status !== 'active') {
        toast.error('Please first click Start App on Dashboard before applying simulation.')
        return
      }

      const { data } = await predictionAPI.applySimulationPlan(values)
      setSimResult(data.simulation)
      setBaseValues(values)
      setCurrent(data.simulation)
      toast.success(data.message || 'Plan applied! 🎯')
      setApplied(true)
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to apply plan')
    }
  }

  const delta = simResult && current ? (simResult.predicted_gpa - current.predicted_gpa).toFixed(2) : null
  const gpaColor = simResult ? (simResult.predicted_gpa >= 8 ? '#00FFB2' : simResult.predicted_gpa >= 7 ? '#FFB800' : '#FF4D94') : '#8B88CC'

  const chartData = [
    { name: 'GPA (×10)', current: (current?.predicted_gpa || 0) * 10, simulated: (simResult?.predicted_gpa || 0) * 10 },
    { name: 'Burnout%', current: current?.burnout_risk || 0, simulated: simResult?.burnout_risk || 0 },
    { name: 'Confidence%', current: current?.confidence_score || 0, simulated: simResult?.confidence_score || 0 },
  ]

  const explainRows = [
    {
      key: 'gpa',
      title: 'Predicted GPA',
      current: Number(current?.predicted_gpa || 0),
      simulated: Number(simResult?.predicted_gpa || 0),
      unit: '/10',
      higherIsBetter: true,
    },
    {
      key: 'burnout',
      title: 'Burnout Risk',
      current: Number(current?.burnout_risk || 0),
      simulated: Number(simResult?.burnout_risk || 0),
      unit: '%',
      higherIsBetter: false,
    },
    {
      key: 'confidence',
      title: 'Prediction Confidence',
      current: Number(current?.confidence_score || 0),
      simulated: Number(simResult?.confidence_score || 0),
      unit: '%',
      higherIsBetter: true,
    },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 20, background: 'linear-gradient(135deg, rgba(108,99,255,0.1), rgba(0,245,255,0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <FlaskConical size={28} color="#6C63FF" />
          <div>
            <h2 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 22, margin: 0, color: '#F0EEFF' }}>What-If Simulation Engine</h2>
            <p style={{ color: '#8B88CC', fontSize: 13, margin: '4px 0 0' }}>Adjust sliders to see how changes affect your predicted outcomes in real-time</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20 }}>
        {/* Sliders */}
        <div className="glass-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: 0, color: '#F0EEFF' }}>Adjust Parameters</h3>
            <button onClick={reset} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '7px 12px', color: '#8B88CC', cursor: 'pointer', fontSize: 12 }}>
              <RotateCcw size={12} /> Reset
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {SLIDERS.map(({ key, label, min, max, step = 1, unit, color }) => (
              <div key={key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: '#F0EEFF', fontWeight: 500 }}>{label}</span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {current && <span style={{ fontSize: 12, color: '#4A4870' }}>saved: {baseValues[key]}{unit}</span>}
                    <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 15, color }}>{values[key]}{unit}</span>
                  </div>
                </div>
                <input type="range" min={min} max={max} step={step} value={values[key]} onChange={e => handleSlider(key, e.target.value)} style={{ width: '100%', accentColor: color }} />
              </div>
            ))}
          </div>
        </div>

        {/* Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="glass-card" style={{ padding: 24 }}>
            <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Simulated Results</h3>
            {simResult ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ textAlign: 'center', padding: '16px', background: `${gpaColor}10`, borderRadius: 12, border: `1px solid ${gpaColor}30` }}>
                  <div style={{ fontSize: 12, color: '#8B88CC', marginBottom: 4 }}>Predicted GPA</div>
                  <div style={{ fontFamily: 'Space Grotesk', fontWeight: 900, fontSize: 48, color: gpaColor, lineHeight: 1 }}>{simResult.predicted_gpa}</div>
                  <div style={{ fontSize: 11, color: '#8B88CC', marginTop: 2 }}>/10.0</div>
                  {delta !== null && (
                    <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      {parseFloat(delta) > 0 ? <TrendingUp size={14} color="#00FFB2" /> : parseFloat(delta) < 0 ? <TrendingDown size={14} color="#FF4D94" /> : null}
                      <span style={{ fontSize: 14, fontWeight: 700, color: parseFloat(delta) > 0 ? '#00FFB2' : parseFloat(delta) < 0 ? '#FF4D94' : '#8B88CC' }}>
                        {parseFloat(delta) > 0 ? '+' : ''}{delta} from current
                      </span>
                    </div>
                  )}
                </div>
                {[
                  ['Risk Level', simResult.risk_level, simResult.risk_level === 'LOW' ? '#00FFB2' : simResult.risk_level === 'MEDIUM' ? '#FFB800' : '#FF4D94'],
                  ['Burnout Risk', `${simResult.burnout_risk}%`, simResult.burnout_risk > 70 ? '#FF4D94' : '#FFB800'],
                  ['Confidence', `${simResult.confidence_score}%`, '#6C63FF'],
                ].map(([label, val, color]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 10 }}>
                    <span style={{ fontSize: 13, color: '#8B88CC' }}>{label}</span>
                    <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color }}>{val}</span>
                  </div>
                ))}
                {loading && <div className="shimmer" style={{ height: 40, borderRadius: 8 }} />}
              </div>
            ) : <div className="shimmer" style={{ height: 200, borderRadius: 8 }} />}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={applyPlan} className="neon-btn" style={{ flex: 1, padding: '11px', fontSize: 13 }} disabled={applied || sameValues(values, baseValues)}>
              {applied ? '✓ Applied!' : '🎯 Apply This Plan'}
            </button>
            <button onClick={reset} style={{ flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '11px', color: '#8B88CC', cursor: 'pointer', fontSize: 13 }}>
              Reset to Current
            </button>
          </div>
        </div>
      </div>

      {/* Comparison chart */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 8px', color: '#F0EEFF' }}>Current vs Simulated Comparison</h3>
        <p style={{ margin: '0 0 14px', color: '#8B88CC', fontSize: 12 }}>Simple rule: for GPA/Confidence higher is better, for Burnout lower is better.</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(160px, 1fr))', gap: 10, marginBottom: 14 }}>
          {explainRows.map((row) => {
            const diff = row.simulated - row.current
            const improved = row.higherIsBetter ? diff >= 0 : diff <= 0
            const diffText = `${diff >= 0 ? '+' : ''}${diff.toFixed(row.unit === '/10' ? 2 : 0)}${row.unit}`
            return (
              <div key={row.key} style={{ border: `1px solid ${improved ? 'rgba(0,255,178,0.3)' : 'rgba(255,77,148,0.3)'}`, background: improved ? 'rgba(0,255,178,0.08)' : 'rgba(255,77,148,0.08)', borderRadius: 10, padding: 10 }}>
                <div style={{ color: '#F0EEFF', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{row.title}</div>
                <div style={{ color: '#8B88CC', fontSize: 11 }}>Current: {row.current}{row.unit}</div>
                <div style={{ color: '#8B88CC', fontSize: 11 }}>Simulated: {row.simulated}{row.unit}</div>
                <div style={{ marginTop: 6, color: improved ? '#00FFB2' : '#FF4D94', fontSize: 12, fontWeight: 700 }}>{improved ? 'Improved' : 'Worse'} ({diffText})</div>
              </div>
            )
          })}
        </div>

        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData} margin={{ left: -10, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="name" tick={{ fill: '#8B88CC', fontSize: 12 }} />
            <YAxis tick={{ fill: '#4A4870', fontSize: 11 }} />
            <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
            <Legend wrapperStyle={{ color: '#8B88CC', fontSize: 12 }} />
            <Bar dataKey="current" name="Current" fill="rgba(139,136,204,0.45)" radius={[6,6,0,0]}>
              <LabelList dataKey="current" position="top" fill="#8B88CC" fontSize={11} formatter={(v) => Number(v).toFixed(1)} />
            </Bar>
            <Bar dataKey="simulated" name="Simulated" fill="#6C63FF" radius={[6,6,0,0]}>
              <LabelList dataKey="simulated" position="top" fill="#C9C4FF" fontSize={11} formatter={(v) => Number(v).toFixed(1)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
