import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/layout/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import DigitalTwin from './pages/DigitalTwin'
import AIInsights from './pages/AIInsights'
import Schedule from './pages/Schedule'
import MoodTracker from './pages/MoodTracker'
import Simulator from './pages/Simulator'
import MemoryMesh from './pages/MemoryMesh'
import DNAReport from './pages/DNAReport'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import Achievements from './pages/Achievements'
import BrowserMonitor from './pages/BrowserMonitor'

function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#0A0A0F' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ width:48, height:48, border:'3px solid rgba(108,99,255,0.3)', borderTop:'3px solid #6C63FF', borderRadius:'50%', animation:'spin 1s linear infinite', margin:'0 auto 16px' }}/>
        <p style={{ color:'#8B88CC', fontSize:14 }}>Loading Digital Twin...</p>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
  if (!user) return <Navigate to="/login" replace />
  return children
}

function AppRoutes() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="twin" element={<DigitalTwin />} />
        <Route path="insights" element={<AIInsights />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="browser" element={<BrowserMonitor />} />
        <Route path="mood" element={<MoodTracker />} />
        <Route path="simulator" element={<Simulator />} />
        <Route path="memory" element={<MemoryMesh />} />
        <Route path="reports" element={<DNAReport />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="settings" element={<Settings />} />
        <Route path="achievements" element={<Achievements />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
