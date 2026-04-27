import { useState, useEffect } from 'react'
import { predictionAPI, academicAPI } from '../services/api'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts'
import { RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'

const RISK_RED_THRESHOLD = 70

function getRiskColor(score) {
  if (score >= RISK_RED_THRESHOLD) return '#FF4D94'
  if (score >= 45) return '#FFB800'
  return '#00FFB2'
}

function deriveSuggestions(prediction, subjects = [], radarData = []) {
  const suggestions = []

  const topAxes = [...radarData]
    .filter(a => a.risk >= 45)
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 3)

  topAxes.forEach(axis => {
    if (axis.axis === 'Health') {
      suggestions.push({ title: 'Reduce burnout load', detail: `Burnout risk is ${prediction.burnout_risk}%. Add recovery blocks and protect sleep.` })
    }
    if (axis.axis === 'Focus') {
      suggestions.push({ title: 'Cut distraction time', detail: `Distraction impact is ${prediction.distraction_impact}%. Limit social apps during study windows.` })
    }
    if (axis.axis === 'Memory') {
      suggestions.push({ title: 'Improve retention', detail: `Memory retention risk is ${prediction.memory_retention_risk}%. Use spaced revision and nightly review.` })
    }
    if (axis.axis === 'Academic') {
      suggestions.push({ title: 'Lift academic baseline', detail: `Predicted GPA is ${prediction.predicted_gpa?.toFixed(2)}/10. Increase assignment completion and class attendance.` })
    }
    if (axis.axis === 'Consistency') {
      suggestions.push({ title: 'Build routine consistency', detail: `Confidence is ${prediction.confidence_score}%. Keep fixed study slots daily for stable output.` })
    }
  })

  const weakSubjects = subjects
    .map(s => {
      const risk = Math.max(
        Math.max(0, 75 - Number(s.attendance_pct || 0)) * 1.2,
        Math.max(0, 65 - Number(s.current_grade || 0)) * 1.1,
        Math.max(0, 70 - Number(s.assignment_completion || 0))
      )
      return { ...s, risk }
    })
    .filter(s => s.risk > 0)
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 2)

  weakSubjects.forEach(s => {
    suggestions.push({
      title: `Prioritize ${s.subject_name}`,
      detail: `Current grade ${s.current_grade}%, attendance ${s.attendance_pct}%, assignment ${s.assignment_completion}%. This subject needs immediate attention.`
    })
  })

  return suggestions.slice(0, 5)
}

export default function DigitalTwin() {
  const [prediction, setPrediction] = useState(null)
  const [subjects, setSubjects] = useState([])
  const [history, setHistory] = useState([])
  const [source, setSource] = useState('')
  const [loading, setLoading] = useState(true)
  const [recalculating, setRecalculating] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const [latestResp, academicResp, historyResp] = await Promise.all([
          predictionAPI.getLatest(),
          academicAPI.getData(),
          predictionAPI.getHistory(10)
        ])

        setSubjects(academicResp.data.subjects || [])
        setHistory(historyResp.data.predictions || [])

        let currentPrediction = latestResp.data.prediction
        let currentSource = 'history'

        const createdAt = currentPrediction?.created_at ? new Date(currentPrediction.created_at) : null
        const ageHours = createdAt ? (Date.now() - createdAt.getTime()) / 36e5 : Infinity

        if (!currentPrediction || ageHours > 6) {
          const generated = await predictionAPI.generate()
          currentPrediction = generated.data.prediction
          currentSource = generated.data.source || 'ai'
        }

        setPrediction(currentPrediction)
        setSource(currentSource)
      } catch {
        toast.error('Unable to load Digital Twin data')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const recalculate = async () => {
    setRecalculating(true)
    try {
      const r = await predictionAPI.generate()
      setPrediction(r.data.prediction)
      setSource(r.data.source || 'ai')
      if (r.data.source === 'heuristic') toast('AI service unavailable: using local analysis from your real activity data.', { icon: '⚠️' })
      else toast.success('Digital Twin updated! 🧬')
    } catch { toast.error('Recalculation failed') } finally { setRecalculating(false) }
  }

  const radarData = prediction ? [
    {
      axis: 'Academic',
      value: Math.min(100, (prediction.predicted_gpa / 10) * 100),
      risk: Math.max(0, 100 - Math.min(100, (prediction.predicted_gpa / 10) * 100))
    },
    { axis: 'Focus', value: 100 - prediction.distraction_impact, risk: prediction.distraction_impact },
    { axis: 'Memory', value: 100 - prediction.memory_retention_risk, risk: prediction.memory_retention_risk },
    { axis: 'Health', value: 100 - prediction.burnout_risk, risk: prediction.burnout_risk },
    { axis: 'Consistency', value: prediction.confidence_score, risk: 100 - prediction.confidence_score },
    { axis: 'Balance', value: Math.max(0, 100 - prediction.distraction_impact - prediction.burnout_risk / 2), risk: Math.min(100, prediction.distraction_impact + prediction.burnout_risk / 2) },
  ] : []

  const highRiskAxes = radarData.filter(d => d.risk >= RISK_RED_THRESHOLD)
  const hasCriticalRadarRisk = highRiskAxes.length > 0
  const focusSuggestions = prediction ? deriveSuggestions(prediction, subjects, radarData) : []

  const gpaColor = prediction ? (prediction.predicted_gpa >= 8 ? '#00FFB2' : prediction.predicted_gpa >= 7 ? '#FFB800' : '#FF4D94') : '#8B88CC'
  const healthScore = prediction ? Math.round((prediction.confidence_score + (100 - prediction.burnout_risk) + (100 - prediction.memory_retention_risk)) / 3) : 0

  if (loading) return <div style={{ display: 'grid', gap: 16 }}>{[...Array(3)].map((_, i) => <div key={i} className="shimmer" style={{ height: 200, borderRadius: 16 }} />)}</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Twin header */}
      <div className="glass-card" style={{ padding: 28, background: 'linear-gradient(135deg, rgba(108,99,255,0.1), rgba(0,245,255,0.05))' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, #6C63FF, #00F5FF)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, boxShadow: '0 0 30px rgba(108,99,255,0.4)', animation: 'float 4s ease-in-out infinite' }} className="float-anim">🧬</div>
            <div>
              <h2 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 24, margin: '0 0 6px', color: '#F0EEFF' }}>Your Digital Twin</h2>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: '#8B88CC' }}>Twin Health:</span>
                <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 20, color: healthScore > 70 ? '#00FFB2' : healthScore > 50 ? '#FFB800' : '#FF4D94' }}>{healthScore}%</span>
                <span style={{ background: `${gpaColor}18`, color: gpaColor, border: `1px solid ${gpaColor}44`, borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 700 }}>{prediction?.risk_level || 'N/A'} RISK</span>
                <span style={{ background: source === 'ai' ? 'rgba(0,255,178,0.12)' : source === 'history' ? 'rgba(108,99,255,0.15)' : 'rgba(255,184,0,0.12)', color: source === 'ai' ? '#00FFB2' : source === 'history' ? '#A7A2FF' : '#FFB800', border: source === 'ai' ? '1px solid rgba(0,255,178,0.28)' : source === 'history' ? '1px solid rgba(167,162,255,0.32)' : '1px solid rgba(255,184,0,0.28)', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700 }}>
                  {source === 'ai' ? 'LIVE AI DATA' : source === 'history' ? 'LATEST SAVED DATA' : 'LOCAL ANALYSIS'}
                </span>
              </div>
            </div>
          </div>
          <button onClick={recalculate} className="neon-btn" style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 8 }} disabled={recalculating}>
            <RefreshCw size={16} style={{ animation: recalculating ? 'spin 1s linear infinite' : 'none' }} />
            {recalculating ? 'Recalculating...' : 'Recalculate Twin'}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Radar Chart */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Behavioral Radar</h3>
          {hasCriticalRadarRisk && (
            <div className="radar-risk-alert" style={{ marginBottom: 12, padding: '8px 10px', borderRadius: 10, fontSize: 12, fontWeight: 700, color: '#FF4D94', border: '1px solid rgba(255,77,148,0.45)', background: 'rgba(255,77,148,0.08)' }}>
              High risk detected: {highRiskAxes.map(a => a.axis).join(', ')}
            </div>
          )}
          {radarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <RadarChart data={radarData} className={hasCriticalRadarRisk ? 'radar-alert-blink' : ''}>
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="axis" tick={{ fill: '#8B88CC', fontSize: 12 }} />
                <Radar name="Twin" dataKey="value" stroke={hasCriticalRadarRisk ? '#FF4D94' : '#6C63FF'} fill={hasCriticalRadarRisk ? '#FF4D94' : '#6C63FF'} fillOpacity={0.22} />
                <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
              </RadarChart>
            </ResponsiveContainer>
          ) : <div className="shimmer" style={{ height: 260, borderRadius: 8 }} />}
        </div>

        {/* Metrics grid */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Prediction Metrics</h3>
          {prediction && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                ['Predicted GPA', prediction.predicted_gpa?.toFixed(2), '/10', gpaColor],
                ['Burnout Risk', prediction.burnout_risk, '%', prediction.burnout_risk > 70 ? '#FF4D94' : '#FFB800'],
                ['Distraction Impact', prediction.distraction_impact, '%', '#00F5FF'],
                ['Memory Retention Risk', prediction.memory_retention_risk, '%', '#6C63FF'],
                ['Confidence Score', prediction.confidence_score, '%', '#00FFB2'],
              ].map(([label, val, unit, color]) => (
                <div key={label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: '#8B88CC' }}>{label}</span>
                    <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 14, color }}>{val}{unit}</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2 }}>
                    <div style={{ width: `${Math.min(100, label.includes('GPA') ? val * 10 : val)}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.8s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Where To Focus Next</h3>
        {focusSuggestions.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {focusSuggestions.map((item, idx) => (
              <div key={`${item.title}-${idx}`} style={{ padding: 14, borderRadius: 12, border: `1px solid ${getRiskColor(highRiskAxes[0]?.risk || 45)}44`, background: 'rgba(255,255,255,0.03)' }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6, color: '#F0EEFF' }}>{item.title}</div>
                <div style={{ fontSize: 12, color: '#B7B4E4', lineHeight: 1.45 }}>{item.detail}</div>
              </div>
            ))}
          </div>
        ) : <div style={{ fontSize: 13, color: '#8B88CC' }}>No major risk detected. Keep your current routine consistent.</div>}
      </div>

      {/* Academic Risk per subject */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Subject-wise Risk Analysis</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
          {subjects.map(s => {
            const risks = []
            if (s.attendance_pct < 75) risks.push({ msg: `Attendance: ${s.attendance_pct}%`, color: '#FF4D94' })
            if (s.current_grade < 65) risks.push({ msg: `Grade: ${s.current_grade}%`, color: '#FFB800' })
            const isHealthy = risks.length === 0
            return (
              <div key={s.id} style={{ padding: 16, background: isHealthy ? 'rgba(0,255,178,0.04)' : 'rgba(255,77,148,0.04)', border: `1px solid ${isHealthy ? 'rgba(0,255,178,0.2)' : 'rgba(255,77,148,0.2)'}`, borderRadius: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#F0EEFF', marginBottom: 8 }}>{s.subject_name}</div>
                {isHealthy ? <div style={{ fontSize: 12, color: '#00FFB2' }}>✓ On track</div> : risks.map((r, i) => <div key={i} style={{ fontSize: 12, color: r.color }}>{r.msg}</div>)}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
