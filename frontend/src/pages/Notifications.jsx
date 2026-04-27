import { useState, useEffect } from 'react'
import { notifAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Bell, Trash2, CheckCheck, Filter } from 'lucide-react'

const TYPE_COLORS = { ALERT: '#FF4D94', WARNING: '#FFB800', SUCCESS: '#00FFB2', INFO: '#00F5FF', ANOMALY: '#6C63FF' }
const TYPE_ICONS = { ALERT: '🚨', WARNING: '⚠️', SUCCESS: '✅', INFO: 'ℹ️', ANOMALY: '🔍' }

export default function Notifications() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => { load() }, [])

  async function load() {
    try {
      const r = await notifAPI.getAll()
      setNotifications(r.data.notifications || [])
    } finally { setLoading(false) }
  }

  const markRead = async (id) => {
    await notifAPI.markRead(id)
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n))
  }

  const markAllRead = async () => {
    await notifAPI.markAllRead()
    setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
    toast.success('All marked as read')
  }

  const deleteNotif = async (id) => {
    await notifAPI.delete(id)
    setNotifications(prev => prev.filter(n => n.id !== id))
  }

  const filtered = filter === 'all' ? notifications : filter === 'unread' ? notifications.filter(n => !n.is_read) : notifications.filter(n => n.type === filter)
  const unreadCount = notifications.filter(n => !n.is_read).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['all', 'unread', 'ALERT', 'WARNING', 'SUCCESS', 'INFO', 'ANOMALY'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ padding: '6px 14px', borderRadius: 20, border: `1px solid ${filter === f ? '#6C63FF' : 'rgba(255,255,255,0.1)'}`, background: filter === f ? 'rgba(108,99,255,0.15)' : 'transparent', color: filter === f ? '#6C63FF' : '#8B88CC', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
              {f}
            </button>
          ))}
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(0,255,178,0.08)', border: '1px solid rgba(0,255,178,0.2)', borderRadius: 8, padding: '8px 14px', color: '#00FFB2', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            <CheckCheck size={14} /> Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{[...Array(5)].map((_, i) => <div key={i} className="shimmer" style={{ height: 80, borderRadius: 12 }} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="glass-card" style={{ padding: 60, textAlign: 'center' }}>
          <Bell size={40} style={{ color: '#4A4870', marginBottom: 16 }} />
          <div style={{ color: '#8B88CC', fontSize: 14 }}>No notifications here</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(n => {
            const color = TYPE_COLORS[n.type] || '#8B88CC'
            return (
              <div key={n.id} onClick={() => !n.is_read && markRead(n.id)} style={{ display: 'flex', gap: 14, padding: '14px 16px', borderRadius: 12, background: n.is_read ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)', border: `1px solid ${n.is_read ? 'rgba(255,255,255,0.05)' : `${color}33`}`, cursor: n.is_read ? 'default' : 'pointer', borderLeft: `3px solid ${n.is_read ? 'rgba(255,255,255,0.05)' : color}`, transition: 'all 0.2s' }}>
                <span style={{ fontSize: 20, flexShrink: 0, marginTop: 2 }}>{TYPE_ICONS[n.type] || '📢'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: 0.5 }}>{n.type}</span>
                    <span style={{ fontSize: 11, color: '#4A4870' }}>{new Date(n.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div style={{ fontSize: 14, color: n.is_read ? '#8B88CC' : '#F0EEFF', lineHeight: 1.5 }}>{n.message}</div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); deleteNotif(n.id) }} style={{ background: 'none', border: 'none', color: '#4A4870', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'flex-start', padding: '2px', transition: 'color 0.2s' }} onMouseOver={e => e.currentTarget.style.color = '#FF4D94'} onMouseOut={e => e.currentTarget.style.color = '#4A4870'}>
                  <Trash2 size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
