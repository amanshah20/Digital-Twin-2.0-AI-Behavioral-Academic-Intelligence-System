import { useState, useEffect } from 'react'
import { userAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Save, User, Bell, Shield, Eye, EyeOff } from 'lucide-react'

const TABS = ['Profile', 'Notifications', 'Security']

export default function Settings() {
  const [tab, setTab] = useState('Profile')
  const [profile, setProfile] = useState({})
  const [prefs, setPrefs] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pw, setPw] = useState({ current: '', new: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)

  useEffect(() => {
    userAPI.getProfile().then(r => {
      const data = r.data
      setProfile({ ...data.profile, name: data.user?.name })
      setPrefs(data.prefs || {})
    }).finally(() => setLoading(false))
  }, [])

  const saveProfile = async () => {
    setSaving(true)
    try {
      await userAPI.updateProfile({ name: profile.name, profile })
      toast.success('Profile updated!')
    } catch { toast.error('Update failed') } finally { setSaving(false) }
  }

  const savePrefs = async () => {
    setSaving(true)
    try {
      await userAPI.updatePreferences(prefs)
      toast.success('Preferences saved!')
    } catch { toast.error('Update failed') } finally { setSaving(false) }
  }

  if (loading) return <div className="shimmer" style={{ height: 400, borderRadius: 16 }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Tab nav */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: 16 }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 18px', borderRadius: 10, border: `1px solid ${tab === t ? '#6C63FF' : 'rgba(255,255,255,0.08)'}`, background: tab === t ? 'rgba(108,99,255,0.12)' : 'transparent', color: tab === t ? '#6C63FF' : '#8B88CC', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            {t === 'Profile' && <User size={14} />}{t === 'Notifications' && <Bell size={14} />}{t === 'Security' && <Shield size={14} />}
            {t}
          </button>
        ))}
      </div>

      {tab === 'Profile' && (
        <div className="glass-card" style={{ padding: 28 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 24px', color: '#F0EEFF' }}>Profile Settings</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[
              ['Name', 'name', 'text'], ['Institution', 'institution', 'text'],
              ['Degree', 'degree', 'text'], ['Specialization', 'specialization', 'text'],
              ['City', 'city', 'text'], ['Country', 'country', 'text'],
            ].map(([label, key, type]) => (
              <div key={key}>
                <label style={{ display: 'block', fontSize: 12, color: '#8B88CC', marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</label>
                <input type={type} className="neon-input" value={profile[key] || ''} onChange={e => setProfile({ ...profile, [key]: e.target.value })} />
              </div>
            ))}
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#8B88CC', marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Sleep Hours</label>
              <div style={{ display: 'flex', align: 'center', gap: 10 }}>
                <input type="range" min="3" max="12" step="0.5" value={profile.avg_sleep_hours || 7} onChange={e => setProfile({ ...profile, avg_sleep_hours: +e.target.value })} style={{ flex: 1, accentColor: '#6C63FF' }} />
                <span style={{ color: '#6C63FF', fontWeight: 700, fontSize: 14, width: 32 }}>{profile.avg_sleep_hours || 7}h</span>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#8B88CC', marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Exercise Days/Week</label>
              <div style={{ display: 'flex', align: 'center', gap: 10 }}>
                <input type="range" min="0" max="7" value={profile.exercise_days || 3} onChange={e => setProfile({ ...profile, exercise_days: +e.target.value })} style={{ flex: 1, accentColor: '#00FFB2' }} />
                <span style={{ color: '#00FFB2', fontWeight: 700, fontSize: 14, width: 24 }}>{profile.exercise_days || 3}</span>
              </div>
            </div>
          </div>
          <button onClick={saveProfile} className="neon-btn" style={{ marginTop: 20, padding: '11px 24px', display: 'flex', alignItems: 'center', gap: 8 }} disabled={saving}>
            <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}

      {tab === 'Notifications' && (
        <div className="glass-card" style={{ padding: 28 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 24px', color: '#F0EEFF' }}>Notification Preferences</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {[['email_alerts', 'Email Alerts', 'Receive alerts via email'], ['inapp_alerts', 'In-App Alerts', 'Show notifications in dashboard'], ['weekly_summary', 'Weekly Summary', 'Sunday 8AM performance summary']].map(([key, label, desc]) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: 12 }}>
                <div><div style={{ fontSize: 14, fontWeight: 600, color: '#F0EEFF' }}>{label}</div><div style={{ fontSize: 12, color: '#8B88CC' }}>{desc}</div></div>
                <div onClick={() => setPrefs({ ...prefs, [key]: prefs[key] ? 0 : 1 })} style={{ width: 44, height: 24, borderRadius: 12, background: prefs[key] ? '#6C63FF' : 'rgba(255,255,255,0.1)', cursor: 'pointer', position: 'relative', transition: 'background 0.3s' }}>
                  <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'white', position: 'absolute', top: 3, left: prefs[key] ? 23 : 3, transition: 'left 0.3s' }} />
                </div>
              </div>
            ))}
            {[['social_limit_hours', 'Social Media Daily Limit', 0, 12, 0.5, 'h', '#FF4D94'], ['attendance_threshold', 'Attendance Warning Threshold', 50, 100, 1, '%', '#FFB800'], ['burnout_threshold', 'Burnout Alert Level', 30, 100, 5, '%', '#FF4D94']].map(([key, label, min, max, step, unit, color]) => (
              <div key={key} style={{ padding: '14px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#F0EEFF' }}>{label}</div>
                  <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color }}>{prefs[key] || 0}{unit}</span>
                </div>
                <input type="range" min={min} max={max} step={step} value={prefs[key] || max * 0.7} onChange={e => setPrefs({ ...prefs, [key]: +e.target.value })} style={{ width: '100%', accentColor: color }} />
              </div>
            ))}
          </div>
          <button onClick={savePrefs} className="neon-btn" style={{ marginTop: 20, padding: '11px 24px', display: 'flex', alignItems: 'center', gap: 8 }} disabled={saving}>
            <Save size={14} /> {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      )}

      {tab === 'Security' && (
        <div className="glass-card" style={{ padding: 28 }}>
          <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 24px', color: '#F0EEFF' }}>Security Settings</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 400 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#8B88CC', marginBottom: 6, fontWeight: 600 }}>NEW PASSWORD</label>
              <div style={{ position: 'relative' }}>
                <input type={showPw ? 'text' : 'password'} className="neon-input" value={pw.new} onChange={e => setPw({ ...pw, new: e.target.value })} placeholder="New password" style={{ paddingRight: 44 }} />
                <button type="button" onClick={() => setShowPw(!showPw)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#8B88CC', cursor: 'pointer' }}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: '#8B88CC', marginBottom: 6, fontWeight: 600 }}>CONFIRM PASSWORD</label>
              <input type="password" className="neon-input" value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} placeholder="Confirm new password" />
            </div>
            <button className="neon-btn" onClick={() => { if (pw.new !== pw.confirm) return toast.error('Passwords do not match'); toast.success('Password change requires OTP — feature coming soon') }} style={{ padding: '11px 24px' }}>
              Change Password
            </button>
          </div>
          <div style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <h4 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color: '#FF4D94', marginBottom: 12 }}>Danger Zone</h4>
            <button onClick={() => toast.error('Account deletion requires email confirmation')} style={{ background: 'rgba(255,77,148,0.08)', border: '1px solid rgba(255,77,148,0.25)', borderRadius: 10, padding: '10px 20px', color: '#FF4D94', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              Delete Account
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
