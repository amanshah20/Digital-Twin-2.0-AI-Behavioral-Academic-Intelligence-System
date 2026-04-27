import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { authAPI } from '../services/api'
import toast, { Toaster } from 'react-hot-toast'
import { Eye, EyeOff } from 'lucide-react'

function OTPInput({ value, onChange }) {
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
          style={{ width: 44, height: 52, textAlign: 'center', fontSize: 22, fontWeight: 700, background: 'rgba(255,255,255,0.04)', border: `1px solid ${digits[i] ? '#6C63FF' : 'rgba(255,255,255,0.12)'}`, borderRadius: 10, color: '#F0EEFF', outline: 'none' }} />
      ))}
    </div>
  )
}

export default function ForgotPassword() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const sendOTP = async (e) => {
    e.preventDefault()
    if (!email) return toast.error('Enter your email')
    setLoading(true)
    try {
      await authAPI.forgotPassword(email)
      toast.success('OTP sent to your email')
      setStep(2)
    } catch (err) { toast.error(err.response?.data?.error || 'Failed') } finally { setLoading(false) }
  }

  const verifyOTP = async () => {
    const cleanOtp = String(otp || '').replace(/\D/g, '').slice(0, 6)
    if (cleanOtp.length < 6) return toast.error('Enter the 6-digit code')
    setLoading(true)
    try {
      await authAPI.verifyOTP(email, cleanOtp, 'reset')
      setStep(3)
    } catch (err) { toast.error(err.response?.data?.error || 'Invalid OTP') } finally { setLoading(false) }
  }

  const resetPassword = async (e) => {
    e.preventDefault()
    if (password.length < 8) return toast.error('Password must be 8+ characters')
    setLoading(true)
    try {
      await authAPI.resetPassword({ email, otp, newPassword: password })
      toast.success('Password reset successfully!')
      setStep(4)
    } catch (err) { toast.error(err.response?.data?.error || 'Reset failed') } finally { setLoading(false) }
  }

  return (
    <div className="particles-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <Toaster position="top-center" />
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg, #6C63FF, #00F5FF)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 24 }}>🔐</div>
          <h1 style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 24, margin: 0, background: 'linear-gradient(135deg, #F0EEFF, #8B88CC)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Reset Password</h1>
        </div>

        <div className="glass-card" style={{ padding: 28 }}>
          {step === 1 && (
            <form onSubmit={sendOTP}>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 17, margin: '0 0 8px', color: '#F0EEFF' }}>Forgot your password?</h3>
              <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 20px' }}>Enter your email and we'll send you a reset code</p>
              <input className="neon-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" style={{ marginBottom: 14 }} />
              <button type="submit" className="neon-btn" style={{ width: '100%' }} disabled={loading}>{loading ? 'Sending...' : 'Send Reset Code'}</button>
            </form>
          )}
          {step === 2 && (
            <div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 17, margin: '0 0 8px', color: '#F0EEFF' }}>Enter Verification Code</h3>
              <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 20px' }}>Code sent to <strong style={{ color: '#6C63FF' }}>{email}</strong></p>
              <OTPInput value={otp} onChange={setOtp} />
              <button onClick={verifyOTP} className="neon-btn" style={{ width: '100%', marginTop: 20 }} disabled={loading || String(otp || '').replace(/\D/g, '').length < 6}>{loading ? 'Verifying...' : 'Verify Code'}</button>
            </div>
          )}
          {step === 3 && (
            <form onSubmit={resetPassword}>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 17, margin: '0 0 20px', color: '#F0EEFF' }}>Set New Password</h3>
              <div style={{ position: 'relative', marginBottom: 14 }}>
                <input className="neon-input" type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="New password (min 8 chars)" style={{ paddingRight: 44 }} />
                <button type="button" onClick={() => setShowPw(!showPw)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#8B88CC', cursor: 'pointer' }}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </div>
              <button type="submit" className="neon-btn" style={{ width: '100%' }} disabled={loading}>{loading ? 'Resetting...' : 'Reset Password'}</button>
            </form>
          )}
          {step === 4 && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
              <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color: '#00FFB2', marginBottom: 8 }}>Password Reset!</h3>
              <p style={{ color: '#8B88CC', marginBottom: 20 }}>Your password has been updated successfully</p>
              <Link to="/login" style={{ display: 'block', textAlign: 'center' }}><button className="neon-btn" style={{ width: '100%' }}>Back to Login</button></Link>
            </div>
          )}
          {step < 4 && <p style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#8B88CC' }}><Link to="/login" style={{ color: '#6C63FF', textDecoration: 'none' }}>← Back to Login</Link></p>}
        </div>
      </div>
    </div>
  )
}
