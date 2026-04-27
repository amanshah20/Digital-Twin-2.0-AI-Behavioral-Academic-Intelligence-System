import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import { Toaster } from 'react-hot-toast'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard', '/twin': 'Digital Twin',
  '/insights': 'AI Insights', '/schedule': 'My Schedule', '/browser': 'Browser Monitor',
  '/mood': 'Mood Tracker', '/simulator': 'What-If Simulator', '/memory': 'Memory Mesh',
  '/reports': 'DNA Report', '/notifications': 'Notifications', '/settings': 'Settings', '/achievements': 'Achievements',
}

export default function Layout() {
  const location = useLocation()
  const title = PAGE_TITLES[location.pathname] || 'Digital Twin 2.0'
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0A0A0F' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Topbar title={title} />
        <main style={{ flex: 1, padding: 24, overflow: 'auto' }}>
          <Outlet />
        </main>
      </div>
      <Toaster position="bottom-right" toastOptions={{ style: { background: '#111118', color: '#F0EEFF', border: '1px solid rgba(255,255,255,0.1)', fontFamily: 'Inter, sans-serif' } }} />
    </div>
  )
}
