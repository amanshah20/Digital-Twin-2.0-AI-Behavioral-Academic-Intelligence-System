import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Search, User, ChevronDown, LogOut, Settings } from 'lucide-react'
import { notifAPI } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { io } from 'socket.io-client'
import toast from 'react-hot-toast'

export default function Topbar({ title = 'Dashboard' }) {
  const [unread, setUnread] = useState(0)
  const [showDropdown, setShowDropdown] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    notifAPI.getUnreadCount().then(r => setUnread(r.data.count)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!user?.id) return

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin
    const socket = io(socketUrl, { transports: ['websocket', 'polling'], withCredentials: true })

    const refreshUnread = () => {
      notifAPI.getUnreadCount().then(r => setUnread(r.data.count || 0)).catch(() => {})
    }

    socket.on('connect', () => {
      socket.emit('join_room', user.id)
      refreshUnread()
    })

    socket.on('notification_new', (payload) => {
      const message = payload?.message || 'You have a new notification.'
      const type = String(payload?.type || 'INFO').toUpperCase()
      if (type === 'WARNING' || type === 'ALERT') toast.error(message)
      else if (type === 'SUCCESS') toast.success(message)
      else toast(message)
      refreshUnread()
    })

    const poll = setInterval(refreshUnread, 30000)

    return () => {
      clearInterval(poll)
      socket.disconnect()
    }
  }, [user?.id])

  const handleLogout = async () => { await logout(); navigate('/login') }

  return (
    <header style={{ height: 64, background: 'rgba(13,13,20,0.95)', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', backdropFilter: 'blur(16px)', position: 'sticky', top: 0, zIndex: 100 }}>
      <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: 800, fontSize: 22, margin: 0, background: 'linear-gradient(135deg, #F0EEFF, #8B88CC)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{title}</h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#4A4870' }} />
          <input placeholder="Search..." style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '7px 12px 7px 32px', color: '#F0EEFF', fontSize: 13, width: 180, outline: 'none' }} />
        </div>
        <button onClick={() => navigate('/notifications')} style={{ position: 'relative', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '8px', cursor: 'pointer', color: '#8B88CC', display: 'flex', alignItems: 'center' }}>
          <Bell size={18} />
          {unread > 0 && <div style={{ position: 'absolute', top: -3, right: -3, width: 16, height: 16, borderRadius: '50%', background: '#FF4D94', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, border: '2px solid #0D0D14' }}>{unread > 9 ? '9+' : unread}</div>}
        </button>
        <div style={{ position: 'relative' }}>
          <button onClick={() => setShowDropdown(!showDropdown)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '6px 12px', cursor: 'pointer', color: '#F0EEFF' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, #6C63FF, #FF4D94)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{user?.name?.[0] || 'U'}</div>
            <span style={{ fontSize: 13, fontWeight: 500 }}>{user?.name?.split(' ')[0] || 'User'}</span>
            <ChevronDown size={14} style={{ color: '#8B88CC' }} />
          </button>
          {showDropdown && (
            <div style={{ position: 'absolute', top: '110%', right: 0, background: '#111118', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, padding: 8, minWidth: 160, zIndex: 200, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
              <button onClick={() => { navigate('/settings'); setShowDropdown(false) }} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: 'none', border: 'none', color: '#F0EEFF', cursor: 'pointer', borderRadius: 8, fontSize: 13, fontWeight: 500 }}><Settings size={14} /> Settings</button>
              <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: 'none', border: 'none', color: '#FF4D94', cursor: 'pointer', borderRadius: 8, fontSize: 13, fontWeight: 500 }}><LogOut size={14} /> Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
