import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useState } from 'react'
import { LayoutDashboard, Cpu, Sparkles, Calendar, Monitor, Smile, FlaskConical, Brain, FileText, Bell, Settings, Trophy, ChevronLeft, ChevronRight, LogOut } from 'lucide-react'

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/twin', icon: Cpu, label: 'Digital Twin' },
  { to: '/insights', icon: Sparkles, label: 'AI Insights' },
  { to: '/schedule', icon: Calendar, label: 'My Schedule' },
  { to: '/browser', icon: Monitor, label: 'Browser Monitor' },
  { to: '/mood', icon: Smile, label: 'Mood Tracker' },
  { to: '/simulator', icon: FlaskConical, label: 'What-If Sim' },
  { to: '/memory', icon: Brain, label: 'Memory Mesh' },
  { to: '/reports', icon: FileText, label: 'DNA Report' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/settings', icon: Settings, label: 'Settings' },
  { to: '/achievements', icon: Trophy, label: 'Achievements' },
]

export default function Sidebar({ unreadCount = 0 }) {
  const [collapsed, setCollapsed] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = async () => { await logout(); navigate('/login') }

  return (
    <aside style={{ width: collapsed ? 68 : 240, minHeight: '100vh', background: '#0D0D14', borderRight: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', transition: 'width 0.3s ease', position: 'relative', flexShrink: 0 }}>
      <div style={{ padding: '20px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #6C63FF, #00F5FF)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 0 15px rgba(108,99,255,0.4)' }}>
          <span style={{ fontSize: 18 }}>🧬</span>
        </div>
        {!collapsed && <div><div style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: 14, color: '#F0EEFF' }}>Digital Twin</div><div style={{ fontSize: 10, color: '#6C63FF', letterSpacing: 1 }}>2.0</div></div>}
      </div>
      <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #6C63FF, #FF4D94)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 14, color: 'white' }}>{user?.name?.[0] || 'U'}</div>
          <div style={{ position: 'absolute', bottom: 1, right: 1, width: 8, height: 8, borderRadius: '50%', background: '#00FFB2', border: '1.5px solid #0D0D14' }} />
        </div>
        {!collapsed && <div style={{ overflow: 'hidden' }}><div style={{ fontSize: 13, fontWeight: 600, color: '#F0EEFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name || 'Student'}</div><div style={{ fontSize: 11, color: '#8B88CC' }}>Online</div></div>}
      </div>
      <nav style={{ flex: 1, padding: '12px 8px', overflow: 'hidden auto' }}>
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`} style={{ marginBottom: 2, overflow: 'hidden' }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <Icon size={18} />
              {label === 'Notifications' && unreadCount > 0 && <div style={{ position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: '50%', background: '#FF4D94', fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700 }}>{unreadCount > 9 ? '9+' : unreadCount}</div>}
            </div>
            {!collapsed && <span style={{ whiteSpace: 'nowrap' }}>{label}</span>}
          </NavLink>
        ))}
      </nav>
      {!collapsed && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.06)', marginBottom: 4 }}>
          <div style={{ fontSize: 11, color: '#4A4870', marginBottom: 6, letterSpacing: 1, textTransform: 'uppercase', fontWeight: 700 }}>Trust Score</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2 }}><div style={{ width: '74%', height: '100%', background: 'linear-gradient(90deg, #FFB800, #00FFB2)', borderRadius: 2 }} /></div>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#FFB800' }}>74</span>
          </div>
        </div>
      )}
      <button onClick={() => setCollapsed(!collapsed)} style={{ position: 'absolute', top: 72, right: -12, width: 24, height: 24, borderRadius: '50%', background: '#1A1A28', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#8B88CC', zIndex: 10 }}>
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
      <div style={{ padding: '8px' }}>
        <button onClick={handleLogout} className="sidebar-item" style={{ width: '100%', background: 'none', border: 'none', color: '#FF4D94', cursor: 'pointer' }}><LogOut size={18} />{!collapsed && <span>Logout</span>}</button>
      </div>
    </aside>
  )
}
