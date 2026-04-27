import { useState, useEffect, useRef } from 'react'
import { reportsAPI, predictionAPI } from '../services/api'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts'
import toast from 'react-hot-toast'
import { FileText, Download, RefreshCw } from 'lucide-react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

export default function DNAReport() {
  const [report, setReport] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [exporting, setExporting] = useState(false)
  const reportRef = useRef()

  useEffect(() => {
    Promise.all([reportsAPI.getHistory()])
      .then(([h]) => {
        setHistory(h.data.reports || [])
        if (h.data.reports?.[0]) setReport(h.data.reports[0])
      })
      .finally(() => setLoading(false))
  }, [])

  const generate = async () => {
    setGenerating(true)
    try {
      const r = await reportsAPI.generate()
      setReport(r.data.report)
      const h = await reportsAPI.getHistory()
      setHistory(h.data.reports || [])
      toast.success('DNA Report generated! 🧬')
    } catch { toast.error('Generation failed') } finally { setGenerating(false) }
  }

  const exportPDF = async () => {
    setExporting(true)
    try {
      const canvas = await html2canvas(reportRef.current, { backgroundColor: '#0A0A0F', scale: 1.5 })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
      const today = new Date().toISOString().split('T')[0]
      pdf.save(`DNA_Report_${today}.pdf`)
      toast.success('PDF downloaded!')
    } catch { toast.error('Export failed') } finally { setExporting(false) }
  }

  const radarData = report ? [
    { axis: 'Study\nDiscipline', value: report.productivity_score || 70 },
    { axis: 'Social\nControl', value: Math.max(0, 100 - (report.distraction_time_minutes || 30) / (report.focus_time_minutes || 120) * 100) },
    { axis: 'Sleep\nQuality', value: 65 },
    { axis: 'Mood\nStability', value: (report.mood_avg || 6) * 10 },
    { axis: 'Memory\nHealth', value: 70 },
    { axis: 'Focus\nConsistency', value: report.focus_time_minutes ? Math.round(report.focus_time_minutes / (report.focus_time_minutes + report.distraction_time_minutes) * 100) : 70 },
  ] : []

  const recs = report?.recommendations ? (typeof report.recommendations === 'string' ? JSON.parse(report.recommendations) : report.recommendations) : []

  if (loading) return <div style={{ display: 'grid', gap: 16 }}>{[...Array(3)].map((_, i) => <div key={i} className="shimmer" style={{ height: 200, borderRadius: 16 }} />)}</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
        <button onClick={generate} className="neon-btn" style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }} disabled={generating}>
          <RefreshCw size={14} style={{ animation: generating ? 'spin 1s linear infinite' : 'none' }} />
          {generating ? 'Generating...' : 'Generate Today\'s Report'}
        </button>
        {report && (
          <button onClick={exportPDF} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(0,245,255,0.08)', border: '1px solid rgba(0,245,255,0.25)', borderRadius: 10, padding: '10px 20px', color: '#00F5FF', cursor: 'pointer', fontSize: 13, fontWeight: 600 }} disabled={exporting}>
            <Download size={14} />
            {exporting ? 'Exporting...' : 'Export PDF'}
          </button>
        )}
      </div>

      {!report ? (
        <div className="glass-card" style={{ padding: 60, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🧬</div>
          <h3 style={{ fontFamily: 'Space Grotesk', color: '#F0EEFF', marginBottom: 8 }}>No DNA Report Yet</h3>
          <p style={{ color: '#8B88CC', marginBottom: 20 }}>Generate your first report to see your behavioral analysis</p>
          <button onClick={generate} className="neon-btn" style={{ padding: '12px 28px' }}>Generate Report</button>
        </div>
      ) : (
        <div ref={reportRef} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Header */}
          <div className="glass-card" style={{ padding: 24, background: 'linear-gradient(135deg, rgba(108,99,255,0.12), rgba(0,245,255,0.06))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, color: '#6C63FF', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 6 }}>Daily DNA Report</div>
                <h2 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 26, margin: '0 0 6px', color: '#F0EEFF' }}>Behavioral Intelligence Summary</h2>
                <div style={{ fontSize: 13, color: '#8B88CC' }}>{new Date(report.report_date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'Space Grotesk', fontWeight: 900, fontSize: 52, color: report.productivity_score > 75 ? '#00FFB2' : report.productivity_score > 50 ? '#FFB800' : '#FF4D94', lineHeight: 1 }}>{report.productivity_score}</div>
                <div style={{ fontSize: 12, color: '#8B88CC' }}>Productivity Score</div>
              </div>
            </div>
          </div>

          {/* Metrics + Radar */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div className="glass-card" style={{ padding: 24 }}>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Behavioral Radar</h3>
              <ResponsiveContainer width="100%" height={240}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.08)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill: '#8B88CC', fontSize: 11 }} />
                  <Radar dataKey="value" stroke="#6C63FF" fill="#6C63FF" fillOpacity={0.2} />
                  <Tooltip contentStyle={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#F0EEFF', fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="glass-card" style={{ padding: 24 }}>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>Session Summary</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {[
                  ['Focus Time', `${Math.round(report.focus_time_minutes)}m`, '#00FFB2'],
                  ['Distraction Time', `${Math.round(report.distraction_time_minutes)}m`, '#FF4D94'],
                  ['Tab Switches', report.tab_switches, '#FFB800'],
                  ['Avg Mood', `${report.mood_avg?.toFixed(1)}/10`, '#6C63FF'],
                  ['Risk Trend', report.risk_trend || 'MEDIUM', report.risk_trend === 'LOW' ? '#00FFB2' : report.risk_trend === 'HIGH' ? '#FF4D94' : '#FFB800'],
                ].map(([label, val, color]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 10 }}>
                    <span style={{ fontSize: 13, color: '#8B88CC' }}>{label}</span>
                    <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color }}>{val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AI Suggestions */}
          <div className="glass-card" style={{ padding: 24 }}>
            <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 16px', color: '#F0EEFF' }}>🤖 AI Recommendations</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
              {recs.map((rec, i) => (
                <div key={i} style={{ background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.2)', borderRadius: 12, padding: 16 }}>
                  <div style={{ fontSize: 13, color: '#F0EEFF', lineHeight: 1.6 }}>{typeof rec === 'string' ? rec : rec.message || rec}</div>
                </div>
              ))}
              {recs.length === 0 && <div style={{ color: '#8B88CC', fontSize: 13 }}>Generate a fresh report to get personalized recommendations</div>}
            </div>
          </div>
        </div>
      )}

      {/* History */}
      {history.length > 1 && (
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, margin: '0 0 12px', color: '#F0EEFF' }}>Report History</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.slice(0, 7).map(r => (
              <div key={r.id} onClick={() => setReport(r)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderRadius: 10, background: report?.id === r.id ? 'rgba(108,99,255,0.1)' : 'rgba(255,255,255,0.02)', border: `1px solid ${report?.id === r.id ? 'rgba(108,99,255,0.3)' : 'rgba(255,255,255,0.05)'}`, cursor: 'pointer', transition: 'all 0.2s' }}>
                <span style={{ fontSize: 13, color: '#F0EEFF' }}>{new Date(r.report_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#8B88CC' }}>Score: <strong style={{ color: r.productivity_score > 75 ? '#00FFB2' : r.productivity_score > 50 ? '#FFB800' : '#FF4D94' }}>{r.productivity_score}</strong></span>
                  <span style={{ fontSize: 12, color: r.risk_trend === 'LOW' ? '#00FFB2' : r.risk_trend === 'HIGH' ? '#FF4D94' : '#FFB800' }}>{r.risk_trend}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
