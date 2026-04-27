import { useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../services/api'
import toast, { Toaster } from 'react-hot-toast'
import { Eye, EyeOff, ChevronRight } from 'lucide-react'

function OTPInput({ value, onChange, error }) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 6).split('')
  const refs = useRef([])

  const handleChange = (i, v) => {
    const digit = v.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[i] = digit || ''
    onChange(next.join('').slice(0, 6))
    if (digit && i < 5) refs.current[i + 1]?.focus()
  }
  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
  }
  const handlePaste = (e) => {
    const p = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    onChange(p)
    refs.current[Math.min(p.length, 5)]?.focus()
  }

  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
      {Array.from({ length: 6 }, (_, i) => (
        <input key={i} ref={r => refs.current[i] = r} maxLength={1} inputMode="numeric" pattern="[0-9]*" value={digits[i] || ''} onChange={e => handleChange(i, e.target.value)} onKeyDown={e => handleKeyDown(i, e)} onPaste={handlePaste}
          style={{ width: 44, height: 52, textAlign: 'center', fontSize: 22, fontWeight: 700, fontFamily: 'Space Grotesk', background: 'rgba(255,255,255,0.04)', border: `1px solid ${error ? '#FF4D94' : digits[i] ? '#6C63FF' : 'rgba(255,255,255,0.12)'}`, borderRadius: 10, color: '#F0EEFF', outline: 'none', transition: 'all 0.2s' }} />
      ))}
    </div>
  )
}

function PasswordStrength({ password }) {
  const checks = [password.length >= 8, /[A-Z]/.test(password), /[0-9]/.test(password), /[^A-Za-z0-9]/.test(password)]
  const strength = checks.filter(Boolean).length
  const colors = ['#FF4D94', '#FFB800', '#FFB800', '#00FFB2']
  const labels = ['Weak', 'Fair', 'Good', 'Strong']
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
        {Array.from({ length: 4 }, (_, i) => <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i < strength ? colors[strength - 1] : 'rgba(255,255,255,0.08)', transition: 'background 0.3s' }} />)}
      </div>
      {password && <div style={{ fontSize: 11, color: colors[strength - 1] || '#8B88CC' }}>{labels[strength - 1] || 'Enter password'}</div>}
    </div>
  )
}

export default function Register() {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [otp, setOtp] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const sendOTP = async (e) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.password) return toast.error('Fill all fields')
    if (form.password !== form.confirm) return toast.error('Passwords do not match')
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters')
    setLoading(true)
    try {
      await authAPI.register({ name: form.name, email: form.email, password: form.password })
      await authAPI.sendOTP(form.email)
      toast.success('OTP sent to your email!')
      setStep(2)
    } catch (err) { toast.error(err.response?.data?.error || 'Registration failed') } finally { setLoading(false) }
  }

  const verifyOTP = async () => {
    const cleanOtp = String(otp || '').replace(/\D/g, '').slice(0, 6)
    if (cleanOtp.length < 6) return toast.error('Enter the 6-digit code')
    setLoading(true)
    try {
      await authAPI.verifyOTP(form.email, cleanOtp)
      toast.success('Email verified! ✓')
      setStep(3)
    } catch (err) { toast.error(err.response?.data?.error || 'Invalid OTP') } finally { setLoading(false) }
  }

  const completeReg = async () => {
    setLoading(true)
    try {
      const r = await authAPI.completeRegistration({
        email: form.email,
        profile: { institution: 'My University', degree: 'B.Tech', semester: 5, avgSleepHours: 7, exerciseDays: 3, stressBaseline: 5, examAnxiety: 'Somewhat', studyMode: 'Mixed', studyEnvironment: 'Home', preferredStudyTime: 'Evening' },
        subjects: [{ name: 'Mathematics', credits: 4, grade: 75, attendance: 85, assignments: 80 }],
        schedule: [],
        socialMedia: [{ platform: 'Instagram', hours: 1.5 }, { platform: 'YouTube', hours: 2 }],
        preferences: { emailAlerts: true, inAppAlerts: true, attendanceThreshold: 75, burnoutThreshold: 70 }
      })
      const { API } = await import('../context/AuthContext')
      localStorage.setItem('accessToken', r.data.accessToken)
      toast.success('Welcome to Digital Twin 2.0! 🧬')
      window.location.href = '/dashboard'
    } catch (err) { toast.error(err.response?.data?.error || 'Setup failed') } finally { setLoading(false) }
  }

  return (
    <div className="particles-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <Toaster position="top-center" />
      <div style={{ width: '100%', maxWidth: 480 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, #6C63FF, #00F5FF)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', boxShadow: '0 0 24px rgba(108,99,255,0.4)', fontSize: 24 }}>🧬</div>
          <h1 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 24, margin: '0 0 4px', background: 'linear-gradient(135deg, #F0EEFF, #8B88CC)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Create Your Digital Twin</h1>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
            {[1, 2, 3].map(s => <div key={s} style={{ width: step >= s ? 32 : 24, height: 6, borderRadius: 3, background: step >= s ? '#6C63FF' : 'rgba(255,255,255,0.1)', transition: 'all 0.3s' }} />)}
          </div>
          <div style={{ fontSize: 12, color: '#8B88CC', marginTop: 8 }}>Step {step} of 3: {['Create Account', 'Verify Email', 'Setup Complete'][step - 1]}</div>
        </div>

        <div className="glass-card" style={{ padding: 28 }}>
          {step === 1 && (
            <form onSubmit={sendOTP}>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 20px', color: '#F0EEFF' }}>Create Account</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div><label style={{ fontSize: 12, color: '#8B88CC', display: 'block', marginBottom: 5, fontWeight: 600 }}>FULL NAME</label><input className="neon-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your full name" /></div>
                <div><label style={{ fontSize: 12, color: '#8B88CC', display: 'block', marginBottom: 5, fontWeight: 600 }}>EMAIL ADDRESS</label><input className="neon-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@university.edu" /></div>
                <div>
                  <label style={{ fontSize: 12, color: '#8B88CC', display: 'block', marginBottom: 5, fontWeight: 600 }}>PASSWORD</label>
                  <div style={{ position: 'relative' }}>
                    <input className="neon-input" type={showPw ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Min 8 characters" style={{ paddingRight: 44 }} />
                    <button type="button" onClick={() => setShowPw(!showPw)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#8B88CC', cursor: 'pointer' }}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  <PasswordStrength password={form.password} />
                </div>
                <div><label style={{ fontSize: 12, color: '#8B88CC', display: 'block', marginBottom: 5, fontWeight: 600 }}>CONFIRM PASSWORD</label><input className="neon-input" type="password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} placeholder="Repeat password" /></div>
                <button type="submit" className="neon-btn" style={{ marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} disabled={loading}>
                  {loading ? 'Sending OTP...' : <>Send Verification Code <ChevronRight size={16} /></>}
                </button>
              </div>
              <p style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#8B88CC' }}>Already have an account? <Link to="/login" style={{ color: '#6C63FF', textDecoration: 'none', fontWeight: 600 }}>Sign In</Link></p>
            </form>
          )}

          {step === 2 && (
            <div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 18, margin: '0 0 8px', color: '#F0EEFF' }}>Verify Your Email</h3>
              <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 24px' }}>Enter the 6-digit code sent to <strong style={{ color: '#6C63FF' }}>{form.email}</strong></p>
              <OTPInput value={otp} onChange={setOtp} />
              <button onClick={verifyOTP} className="neon-btn" style={{ width: '100%', marginTop: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} disabled={loading || String(otp || '').replace(/\D/g, '').length < 6}>
                {loading ? 'Verifying...' : 'Verify Code ✓'}
              </button>
              <button onClick={() => setStep(1)} style={{ width: '100%', marginTop: 10, background: 'none', border: 'none', color: '#8B88CC', cursor: 'pointer', fontSize: 13 }}>← Go back</button>
            </div>
          )}

          {step === 3 && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 56, marginBottom: 12 }}>🧬</div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 22, color: '#F0EEFF', marginBottom: 8 }}>Email Verified!</h3>
              <p style={{ color: '#8B88CC', fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>Your account is ready. We'll set up your Digital Twin with default settings. You can customize everything in Settings later.</p>
              <button onClick={completeReg} className="neon-btn" style={{ width: '100%', padding: '14px', fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }} disabled={loading}>
                {loading ? <><div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> Creating Your Twin...</> : '🚀 Launch My Digital Twin'}
              </button>
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
