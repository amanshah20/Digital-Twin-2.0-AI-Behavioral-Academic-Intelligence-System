import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        style: { background: '#111118', color: '#F0EEFF', border: '1px solid rgba(108,99,255,0.3)', borderRadius: '12px', fontSize: '14px' },
        success: { iconTheme: { primary: '#00FFB2', secondary: '#111118' } },
        error: { iconTheme: { primary: '#FF4D94', secondary: '#111118' } },
      }}
    />
  </React.StrictMode>
)
