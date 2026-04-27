import { useState, useEffect } from 'react'
import { API } from '../context/AuthContext'

const ALL_BADGES = [
  { key: 'twin_born', name: 'Twin Born', desc: 'Complete registration and create your Digital Twin', icon: '🧬', color: '#6C63FF' },
  { key: 'data_champion', name: 'Data Champion', desc: '7 consecutive days of validated data entry', icon: '🏆', color: '#FFB800' },
  { key: 'focus_master', name: 'Focus Master', desc: '5 study sessions with focus score > 85%', icon: '🎯', color: '#00F5FF' },
  { key: 'early_bird', name: 'Early Bird', desc: 'Log 5 study sessions before 9AM', icon: '🌅', color: '#FFB800' },
  { key: 'night_owl', name: 'Night Owl', desc: 'Log 5 study sessions after 10PM', icon: '🦉', color: '#6C63FF' },
  { key: 'memory_keeper', name: 'Memory Keeper', desc: 'Revise 20 topics on their due date', icon: '🧠', color: '#00FFB2' },
  { key: 'burnout_survivor', name: 'Burnout Survivor', desc: 'Recover from >70% burnout risk to <30%', icon: '💪', color: '#FF4D94' },
  { key: 'gpa_climber', name: 'GPA Climber', desc: 'Improve predicted GPA by 0.3+ points in a month', icon: '📈', color: '#00FFB2' },
  { key: 'screen_detox', name: 'Screen Detox', desc: '7 days of social media under daily threshold', icon: '📵', color: '#00F5FF' },
  { key: 'perfect_week', name: 'Perfect Week', desc: 'All metrics green for 7 consecutive days', icon: '⭐', color: '#FFB800' },
]

export default function Achievements() {
  const [earned, setEarned] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    API.get('/users/profile').then(r => setEarned(r.data.achievements || [])).finally(() => setLoading(false))
  }, [])

  const earnedKeys = new Set(earned.map(a => a.badge_key))
  const earnedCount = earned.length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: 24, background: 'linear-gradient(135deg, rgba(255,184,0,0.08), rgba(108,99,255,0.06))' }}>
        <div style={{ display: 'flex', align: 'center', gap: 16 }}>
          <div style={{ fontSize: 48 }}>🏆</div>
          <div>
            <h2 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 24, margin: '0 0 6px', color: '#F0EEFF' }}>Achievements</h2>
            <p style={{ color: '#8B88CC', margin: '0 0 12px', fontSize: 14 }}>Track your milestones and unlock badges by improving your academic performance</p>
            <div style={{ display: 'flex', align: 'center', gap: 12 }}>
              <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 24, color: '#FFB800' }}>{earnedCount}</span>
              <span style={{ color: '#8B88CC', fontSize: 14 }}>/ {ALL_BADGES.length} badges earned</span>
              <div style={{ flex: 1, maxWidth: 200, height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3 }}>
                <div style={{ width: `${(earnedCount / ALL_BADGES.length) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #FFB800, #6C63FF)', borderRadius: 3, transition: 'width 0.8s ease' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Earned section */}
      {earnedCount > 0 && (
        <div>
          <div style={{ fontSize: 11, color: '#4A4870', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 12 }}>Earned ({earnedCount})</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
            {ALL_BADGES.filter(b => earnedKeys.has(b.key)).map(badge => {
              const earnedData = earned.find(e => e.badge_key === badge.key)
              return (
                <div key={badge.key} className="glass-card" style={{ padding: 20, border: `1px solid ${badge.color}33`, background: `${badge.color}08`, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 0, right: 0, width: 80, height: 80, borderRadius: '0 0 0 80px', background: `${badge.color}08` }} />
                  <div style={{ fontSize: 36, marginBottom: 10 }}>{badge.icon}</div>
                  <div style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, color: badge.color, marginBottom: 4 }}>{badge.name}</div>
                  <div style={{ fontSize: 12, color: '#8B88CC', lineHeight: 1.5, marginBottom: 8 }}>{badge.desc}</div>
                  <div style={{ fontSize: 11, color: badge.color, opacity: 0.7 }}>
                    Earned {earnedData?.unlocked_at ? new Date(earnedData.unlocked_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'recently'}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Locked section */}
      <div>
        <div style={{ fontSize: 11, color: '#4A4870', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginBottom: 12 }}>Locked ({ALL_BADGES.length - earnedCount})</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
          {ALL_BADGES.filter(b => !earnedKeys.has(b.key)).map(badge => (
            <div key={badge.key} style={{ padding: 20, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, opacity: 0.6 }}>
              <div style={{ fontSize: 36, marginBottom: 10, filter: 'grayscale(1)' }}>{badge.icon}</div>
              <div style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16, color: '#4A4870', marginBottom: 4 }}>{badge.name}</div>
              <div style={{ fontSize: 12, color: '#4A4870', lineHeight: 1.5 }}>{badge.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
