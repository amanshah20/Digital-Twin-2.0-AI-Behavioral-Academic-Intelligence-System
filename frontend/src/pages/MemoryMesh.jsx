import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { CalendarClock, Plus, ClipboardCheck, Trash2 } from 'lucide-react'
import { monitoringAPI, revisionAPI } from '../services/api'

const TASK_STATUS_COLORS = {
  today: '#00F5FF',
  upcoming: '#6C63FF',
  pending: '#FF4D94',
  completed: '#00FFB2',
  scheduled: '#6C63FF',
}

function formatDate(dateText) {
  if (!dateText) return 'Not set'
  const d = new Date(`${dateText}T00:00:00`)
  if (Number.isNaN(d.getTime())) return dateText
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function MemoryMesh() {
  const [loading, setLoading] = useState(true)
  const [addingTask, setAddingTask] = useState(false)
  const [monitoringStatus, setMonitoringStatus] = useState('inactive')
  const [tasks, setTasks] = useState([])
  const [taskFilter, setTaskFilter] = useState('all')
  const [summary, setSummary] = useState({ total: 0, dueToday: 0, pending: 0, upcoming: 0, completed: 0 })

  const [form, setForm] = useState({
    task_heading: '',
    task_name: '',
    description: '',
    schedule_type: 'today',
    scheduled_date: '',
    scheduled_time: '',
  })

  useEffect(() => {
    loadAll()
  }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [tasksRes, monitorRes] = await Promise.allSettled([
        revisionAPI.getTasks(),
        monitoringAPI.getStatus(),
      ])

      if (tasksRes.status === 'fulfilled') {
        setTasks(tasksRes.value.data.tasks || [])
        setSummary(tasksRes.value.data.summary || { total: 0, dueToday: 0, pending: 0, upcoming: 0, completed: 0 })
      } else {
        toast.error('Unable to load Memory Mesh tasks')
      }

      if (monitorRes.status === 'fulfilled') {
        setMonitoringStatus(monitorRes.value.data.status || 'inactive')
      } else {
        // Keep task planner usable when monitoring service is temporarily unavailable.
        setMonitoringStatus('active')
      }
    } catch {
      toast.error('Unable to load Memory Mesh tasks')
    } finally {
      setLoading(false)
    }
  }

  const appStarted = monitoringStatus === 'active'

  async function addTask() {
    if (!appStarted) {
      toast.error('Click Start App on Dashboard before adding tasks.')
      return
    }

    if (!form.task_heading || !form.task_name || !form.description) {
      toast.error('Heading, task name, and description are required.')
      return
    }

    if (!form.scheduled_time) {
      toast.error('Please set a scheduled time.')
      return
    }

    if (form.schedule_type === 'custom' && !form.scheduled_date) {
      toast.error('Please select a date for custom schedule.')
      return
    }

    setAddingTask(true)
    try {
      await revisionAPI.addTask({
        task_heading: form.task_heading,
        task_name: form.task_name,
        description: form.description,
        schedule_type: form.schedule_type,
        scheduled_date: form.schedule_type === 'custom' ? form.scheduled_date : undefined,
        scheduled_time: form.scheduled_time,
      })
      toast.success('Task added successfully')
      setForm({ task_heading: '', task_name: '', description: '', schedule_type: 'today', scheduled_date: '', scheduled_time: '' })
      await loadAll()
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to add task')
    } finally {
      setAddingTask(false)
    }
  }

  async function checkoutTask(taskId) {
    if (!appStarted) {
      toast.error('Click Start App on Dashboard before check-out.')
      return
    }

    try {
      const { data } = await revisionAPI.checkoutTask(taskId)
      toast.success(data.message || 'Work done')
      await loadAll()
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to checkout task')
    }
  }

  async function removeTask(taskId) {
    try {
      await revisionAPI.deleteTask(taskId)
      toast.success('Task removed')
      await loadAll()
    } catch {
      toast.error('Failed to remove task')
    }
  }

  const filteredTasks = taskFilter === 'all' ? tasks : tasks.filter((t) => t.status === taskFilter)

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        {[...Array(3)].map((_, i) => <div key={i} className="shimmer" style={{ height: 130, borderRadius: 16 }} />)}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card" style={{ padding: 16, border: appStarted ? '1px solid rgba(0,255,178,0.3)' : '1px solid rgba(255,77,148,0.28)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: '#8B88CC' }}>
            {appStarted
              ? 'Task scheduling is enabled. Add tasks, schedule time, and check them out when done.'
              : 'Start App from Dashboard first. Then task scheduling and checkout will work.'}
          </span>
          <span style={{ color: appStarted ? '#00FFB2' : '#FF4D94', fontWeight: 700, fontSize: 12 }}>
            {appStarted ? 'APP ACTIVE' : 'APP INACTIVE'}
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
        {[
          ['Total Tasks', summary.total, '#6C63FF'],
          ['Due Today', summary.dueToday, '#00F5FF'],
          ['Pending', summary.pending, '#FF4D94'],
          ['Upcoming', summary.upcoming, '#FFB800'],
          ['Completed', summary.completed, '#00FFB2'],
        ].map(([label, value, color]) => (
          <div key={label} className="glass-card" style={{ padding: 14, textAlign: 'center', borderColor: `${color}33` }}>
            <div style={{ fontFamily: 'Space Grotesk', fontWeight: 800, fontSize: 26, color }}>{value}</div>
            <div style={{ fontSize: 12, color: '#8B88CC' }}>{label}</div>
          </div>
        ))}
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 12px', color: '#F0EEFF', fontFamily: 'Space Grotesk', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CalendarClock size={18} /> Task Scheduler
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
          <input className="neon-input" placeholder="Task Heading" value={form.task_heading} onChange={(e) => setForm({ ...form, task_heading: e.target.value })} />
          <input className="neon-input" placeholder="Task Name" value={form.task_name} onChange={(e) => setForm({ ...form, task_name: e.target.value })} />
        </div>

        <textarea className="neon-input" rows={2} placeholder="Task Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ marginBottom: 10 }} />

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          {[
            ['today', 'Schedule For Today'],
            ['tomorrow', 'Schedule For Tomorrow'],
            ['custom', 'Schedule For Other Date'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setForm({ ...form, schedule_type: key })}
              style={{
                padding: '7px 12px',
                borderRadius: 20,
                border: `1px solid ${form.schedule_type === key ? '#6C63FF' : 'rgba(255,255,255,0.1)'}`,
                background: form.schedule_type === key ? 'rgba(108,99,255,0.14)' : 'transparent',
                color: form.schedule_type === key ? '#B6B1FF' : '#8B88CC',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: form.schedule_type === 'custom' ? '1fr 1fr 180px' : '1fr 180px', gap: 10 }}>
          {form.schedule_type === 'custom' && (
            <input type="date" className="neon-input" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} />
          )}
          <input type="time" className="neon-input" value={form.scheduled_time} onChange={(e) => setForm({ ...form, scheduled_time: e.target.value })} />
          <button
            onClick={addTask}
            disabled={addingTask || !appStarted}
            className="neon-btn"
            style={{ opacity: addingTask || !appStarted ? 0.6 : 1, cursor: addingTask || !appStarted ? 'not-allowed' : 'pointer' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Plus size={14} /> {addingTask ? 'Adding...' : 'Add Task'}</span>
          </button>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, color: '#F0EEFF', fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 16 }}>Scheduled Tasks</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['all', 'today', 'upcoming', 'pending', 'completed'].map((f) => (
              <button
                key={f}
                onClick={() => setTaskFilter(f)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 20,
                  border: `1px solid ${taskFilter === f ? '#6C63FF' : 'rgba(255,255,255,0.1)'}`,
                  background: taskFilter === f ? 'rgba(108,99,255,0.14)' : 'transparent',
                  color: taskFilter === f ? '#B6B1FF' : '#8B88CC',
                  cursor: 'pointer',
                  fontSize: 12,
                  textTransform: 'capitalize',
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filteredTasks.map((task) => (
            <div key={task.id} style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 12, background: 'rgba(255,255,255,0.02)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ color: '#8B88CC', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 3 }}>{task.task_heading}</div>
                  <div style={{ color: '#F0EEFF', fontWeight: 700, fontSize: 14 }}>{task.task_name}</div>
                  <div style={{ color: '#8B88CC', fontSize: 12, marginTop: 4 }}>{task.description}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#8B88CC' }}>{formatDate(task.scheduled_date)} at {task.scheduled_time}</div>
                  <div style={{ marginTop: 5, fontSize: 12, fontWeight: 700, color: TASK_STATUS_COLORS[task.status] || '#8B88CC', textTransform: 'capitalize' }}>
                    {task.status}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                <button
                  onClick={() => checkoutTask(task.id)}
                  disabled={task.status === 'completed' || !appStarted}
                  style={{
                    background: task.status === 'completed' ? 'rgba(0,255,178,0.08)' : 'rgba(0,245,255,0.08)',
                    border: `1px solid ${task.status === 'completed' ? 'rgba(0,255,178,0.3)' : 'rgba(0,245,255,0.25)'}`,
                    borderRadius: 8,
                    color: task.status === 'completed' ? '#00FFB2' : '#00F5FF',
                    fontWeight: 700,
                    cursor: task.status === 'completed' || !appStarted ? 'not-allowed' : 'pointer',
                    padding: '7px 10px',
                    fontSize: 12,
                    opacity: task.status === 'completed' || !appStarted ? 0.6 : 1,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><ClipboardCheck size={13} /> Check Out Task</span>
                </button>
                <button
                  onClick={() => removeTask(task.id)}
                  style={{
                    background: 'rgba(255,77,148,0.08)',
                    border: '1px solid rgba(255,77,148,0.25)',
                    borderRadius: 8,
                    color: '#FF4D94',
                    cursor: 'pointer',
                    padding: '7px 10px',
                    fontSize: 12,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Trash2 size={13} /> Remove</span>
                </button>
              </div>
            </div>
          ))}

          {filteredTasks.length === 0 && (
            <div style={{ textAlign: 'center', color: '#4A4870', padding: '20px 0' }}>No tasks in this filter.</div>
          )}
        </div>
      </div>
    </div>
  )
}
