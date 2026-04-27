import { useMemo, useRef, useState } from 'react'
import Webcam from 'react-webcam'

export default function MoodTracker() {
  const webcamRef = useRef(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [capturePreview, setCapturePreview] = useState('')
  const [attemptCount, setAttemptCount] = useState(0)
  const [result, setResult] = useState(null)
  const [resultsLog, setResultsLog] = useState([])

  const fixedResults = useMemo(() => ([
    { key: 'happy', label: 'Happy', color: '#00FFB2', emoji: '😊' },
    { key: 'sad_little', label: 'Sad Little', color: '#FFB800', emoji: '😕' },
    { key: 'sad', label: 'Sad', color: '#FF4D94', emoji: '😔' },
    { key: 'very_happy', label: 'Very Happy', color: '#00F5FF', emoji: '🤩' },
  ]), [])

  const openCamera = () => {
    setCameraOpen(true)
    setResult(null)
  }

  const captureAndAnalyze = () => {
    if (!webcamRef.current) return

    const image = webcamRef.current.getScreenshot()
    if (!image) return

    const nextAttempt = attemptCount + 1
    const orderedResult = fixedResults[(nextAttempt - 1) % fixedResults.length]

    setCapturePreview(image)
    setAnalyzing(true)

    setTimeout(() => {
      const finalResult = {
        ...orderedResult,
        attempt: nextAttempt,
        message: `Attempt ${nextAttempt}: ${orderedResult.label}`,
      }

      setAttemptCount(nextAttempt)
      setResult(finalResult)
      setResultsLog((prev) => [finalResult, ...prev].slice(0, 8))
      setAnalyzing(false)
      setCameraOpen(false)
    }, 1800)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 22, margin: '0 0 6px', color: '#F0EEFF' }}>
          Track Mood By Camera
        </h3>
        <p style={{ color: '#8B88CC', fontSize: 13, margin: '0 0 16px' }}>
          Flow: click Track Mood, camera opens, capture image, show analyzing, then result appears.
        </p>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <button onClick={openCamera} className="neon-btn" disabled={cameraOpen || analyzing}>
            Track My Mood
          </button>
          {cameraOpen && (
            <button
              onClick={() => setCameraOpen(false)}
              style={{
                background: 'rgba(255,77,148,0.1)',
                border: '1px solid rgba(255,77,148,0.35)',
                color: '#FF4D94',
                borderRadius: 10,
                padding: '10px 14px',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              Close Camera
            </button>
          )}
        </div>

        {cameraOpen && (
          <div style={{ border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, overflow: 'hidden', background: '#0A0A0F', marginBottom: 14 }}>
            <Webcam
              ref={webcamRef}
              audio={false}
              mirrored
              screenshotFormat="image/jpeg"
              screenshotQuality={0.85}
              videoConstraints={{ facingMode: 'user', width: 640, height: 420 }}
              style={{ width: '100%', maxHeight: 380, objectFit: 'cover' }}
            />
            <div style={{ padding: 12 }}>
              <button onClick={captureAndAnalyze} className="neon-btn" disabled={analyzing}>
                {analyzing ? 'Analyzing...' : 'Capture Image'}
              </button>
            </div>
          </div>
        )}

        {analyzing && (
          <div style={{ background: 'rgba(0,245,255,0.08)', border: '1px solid rgba(0,245,255,0.22)', borderRadius: 10, padding: 12, color: '#00F5FF', fontWeight: 600, fontSize: 13 }}>
            Analyzing facial expression...
          </div>
        )}

        {result && (
          <div style={{ marginTop: 14, background: `${result.color}12`, border: `1px solid ${result.color}66`, borderRadius: 12, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 24 }}>{result.emoji}</span>
              <strong style={{ color: result.color, fontSize: 16 }}>{result.label}</strong>
            </div>
            <div style={{ color: '#8B88CC', fontSize: 12 }}>{result.message}</div>
          </div>
        )}

        {(capturePreview || resultsLog.length > 0) && (
          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 12 }}>
              <div style={{ color: '#8B88CC', fontSize: 12, marginBottom: 8 }}>Last Captured Image</div>
              {capturePreview ? (
                <img src={capturePreview} alt="capture-preview" style={{ width: '100%', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }} />
              ) : (
                <div style={{ color: '#4A4870', fontSize: 12 }}>No image captured yet.</div>
              )}
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 12 }}>
              <div style={{ color: '#8B88CC', fontSize: 12, marginBottom: 8 }}>Recent Results (Ordered)</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {resultsLog.length === 0 && <div style={{ color: '#4A4870', fontSize: 12 }}>No result yet.</div>}
                {resultsLog.map((item) => (
                  <div key={`attempt-${item.attempt}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '8px 10px' }}>
                    <span style={{ color: '#F0EEFF', fontSize: 12 }}>Attempt {item.attempt}</span>
                    <span style={{ color: item.color, fontSize: 12, fontWeight: 700 }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
