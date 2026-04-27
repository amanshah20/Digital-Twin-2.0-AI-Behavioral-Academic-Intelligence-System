import { useState, useEffect } from 'react'
import { userAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Save, Clock, CheckCircle2 } from 'lucide-react'

const ROUTINE_ACTIVITY_NAMES = {
  wakeUpTime: 'Wake Up',
  breakfastTime: 'Breakfast',
  morningStudy: 'Morning Study',
  lunchTime: 'Lunch',
  college: 'College',
  eveningSnackTime: 'Evening Snacks',
  eveningStudy: 'Evening Study',
  sleepTime: 'Sleep',
}

const DEFAULT_ROUTINE = {
  wakeUpTime: '06:30',
  breakfastTime: '08:00',
  morningStudyStart: '09:00',
  morningStudyEnd: '11:00',
  lunchTime: '13:00',
  collegeStart: '14:00',
  collegeEnd: '17:00',
  eveningSnackTime: '17:30',
  eveningStudyStart: '19:00',
  eveningStudyEnd: '21:00',
  sleepTime: '23:00',
}

const ROUTINE_ROWS = [
  { key: 'wakeUpTime', label: 'Wake Up Time', type: 'single' },
  { key: 'breakfastTime', label: 'Breakfast Time', type: 'single' },
  { key: 'morningStudy', label: 'Morning Study Time', type: 'range', startKey: 'morningStudyStart', endKey: 'morningStudyEnd' },
  { key: 'lunchTime', label: 'Lunch Time', type: 'single' },
  { key: 'college', label: 'College Time', type: 'range', startKey: 'collegeStart', endKey: 'collegeEnd' },
  { key: 'eveningSnackTime', label: 'Evening Snacks Time', type: 'single' },
  { key: 'eveningStudy', label: 'Evening Study Time', type: 'range', startKey: 'eveningStudyStart', endKey: 'eveningStudyEnd' },
  { key: 'sleepTime', label: 'Sleeping Time', type: 'single' },
]

const SCHEDULE_META = {
  [ROUTINE_ACTIVITY_NAMES.wakeUpTime]: { type: 'routine', defaultDuration: 15 },
  [ROUTINE_ACTIVITY_NAMES.breakfastTime]: { type: 'meal', defaultDuration: 30 },
  [ROUTINE_ACTIVITY_NAMES.morningStudy]: { type: 'study', defaultDuration: 120 },
  [ROUTINE_ACTIVITY_NAMES.lunchTime]: { type: 'meal', defaultDuration: 45 },
  [ROUTINE_ACTIVITY_NAMES.college]: { type: 'class', defaultDuration: 180 },
  [ROUTINE_ACTIVITY_NAMES.eveningSnackTime]: { type: 'meal', defaultDuration: 20 },
  [ROUTINE_ACTIVITY_NAMES.eveningStudy]: { type: 'study', defaultDuration: 120 },
  [ROUTINE_ACTIVITY_NAMES.sleepTime]: { type: 'sleep', defaultDuration: 480 },
}

function toMinutes(time) {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return 0
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function toTimeString(minutes) {
  const normalized = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60).toString().padStart(2, '0')
  const m = (normalized % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}

function durationBetween(start, end) {
  if (!start || !end) return 0
  let diff = toMinutes(end) - toMinutes(start)
  if (diff <= 0) diff += 1440
  return diff
}

function activityByName(schedule, name) {
  return (schedule || []).find((item) => item.activity_name === name)
}

function routineFromSchedule(schedule) {
  const next = { ...DEFAULT_ROUTINE }

  const wake = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.wakeUpTime)
  const breakfast = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.breakfastTime)
  const morningStudy = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.morningStudy)
  const lunch = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.lunchTime)
  const college = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.college)
  const snacks = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.eveningSnackTime)
  const eveningStudy = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.eveningStudy)
  const sleep = activityByName(schedule, ROUTINE_ACTIVITY_NAMES.sleepTime)

  if (wake?.scheduled_time) next.wakeUpTime = wake.scheduled_time
  if (breakfast?.scheduled_time) next.breakfastTime = breakfast.scheduled_time
  if (morningStudy?.scheduled_time) {
    next.morningStudyStart = morningStudy.scheduled_time
    next.morningStudyEnd = toTimeString(toMinutes(morningStudy.scheduled_time) + (parseInt(morningStudy.duration_minutes) || SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.morningStudy].defaultDuration))
  }
  if (lunch?.scheduled_time) next.lunchTime = lunch.scheduled_time
  if (college?.scheduled_time) {
    next.collegeStart = college.scheduled_time
    next.collegeEnd = toTimeString(toMinutes(college.scheduled_time) + (parseInt(college.duration_minutes) || SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.college].defaultDuration))
  }
  if (snacks?.scheduled_time) next.eveningSnackTime = snacks.scheduled_time
  if (eveningStudy?.scheduled_time) {
    next.eveningStudyStart = eveningStudy.scheduled_time
    next.eveningStudyEnd = toTimeString(toMinutes(eveningStudy.scheduled_time) + (parseInt(eveningStudy.duration_minutes) || SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.eveningStudy].defaultDuration))
  }
  if (sleep?.scheduled_time) next.sleepTime = sleep.scheduled_time

  return next
}

function activitiesFromRoutine(routine) {
  return [
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.wakeUpTime].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.wakeUpTime,
      scheduled_time: routine.wakeUpTime,
      duration_minutes: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.wakeUpTime].defaultDuration,
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.breakfastTime].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.breakfastTime,
      scheduled_time: routine.breakfastTime,
      duration_minutes: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.breakfastTime].defaultDuration,
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.morningStudy].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.morningStudy,
      scheduled_time: routine.morningStudyStart,
      duration_minutes: durationBetween(routine.morningStudyStart, routine.morningStudyEnd),
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.lunchTime].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.lunchTime,
      scheduled_time: routine.lunchTime,
      duration_minutes: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.lunchTime].defaultDuration,
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.college].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.college,
      scheduled_time: routine.collegeStart,
      duration_minutes: durationBetween(routine.collegeStart, routine.collegeEnd),
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.eveningSnackTime].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.eveningSnackTime,
      scheduled_time: routine.eveningSnackTime,
      duration_minutes: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.eveningSnackTime].defaultDuration,
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.eveningStudy].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.eveningStudy,
      scheduled_time: routine.eveningStudyStart,
      duration_minutes: durationBetween(routine.eveningStudyStart, routine.eveningStudyEnd),
      is_optional: 0,
    },
    {
      activity_type: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.sleepTime].type,
      activity_name: ROUTINE_ACTIVITY_NAMES.sleepTime,
      scheduled_time: routine.sleepTime,
      duration_minutes: SCHEDULE_META[ROUTINE_ACTIVITY_NAMES.sleepTime].defaultDuration,
      is_optional: 0,
    },
  ]
}

function buildRoutineTasks(routine) {
  return [
    { taskName: ROUTINE_ACTIVITY_NAMES.wakeUpTime, scheduledTime: routine.wakeUpTime, displayTime: routine.wakeUpTime },
    { taskName: ROUTINE_ACTIVITY_NAMES.breakfastTime, scheduledTime: routine.breakfastTime, displayTime: routine.breakfastTime },
    {
      taskName: ROUTINE_ACTIVITY_NAMES.morningStudy,
      scheduledTime: routine.morningStudyStart,
      displayTime: `${routine.morningStudyStart} to ${routine.morningStudyEnd}`,
    },
    { taskName: ROUTINE_ACTIVITY_NAMES.lunchTime, scheduledTime: routine.lunchTime, displayTime: routine.lunchTime },
    {
      taskName: ROUTINE_ACTIVITY_NAMES.college,
      scheduledTime: routine.collegeStart,
      displayTime: `${routine.collegeStart} to ${routine.collegeEnd}`,
    },
    { taskName: ROUTINE_ACTIVITY_NAMES.eveningSnackTime, scheduledTime: routine.eveningSnackTime, displayTime: routine.eveningSnackTime },
    {
      taskName: ROUTINE_ACTIVITY_NAMES.eveningStudy,
      scheduledTime: routine.eveningStudyStart,
      displayTime: `${routine.eveningStudyStart} to ${routine.eveningStudyEnd}`,
    },
    { taskName: ROUTINE_ACTIVITY_NAMES.sleepTime, scheduledTime: routine.sleepTime, displayTime: routine.sleepTime },
  ]
}

function statusLabel(status) {
  if (status === 'early') return 'Done Early'
  if (status === 'on_time') return 'Done On Time'
  if (status === 'late') return 'Done Late'
  return 'Done'
}

function statusColor(status) {
  if (status === 'early' || status === 'on_time') return '#00FFB2'
  if (status === 'late') return '#FFB800'
  return '#8B88CC'
}

export default function Schedule() {
  const [routine, setRoutine] = useState(DEFAULT_ROUTINE)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [completionsByTask, setCompletionsByTask] = useState({})
  const [markingTask, setMarkingTask] = useState('')
  const [clearingTask, setClearingTask] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState({ text: '', type: 'info' })

  useEffect(() => {
    Promise.all([userAPI.getSchedule(), userAPI.getTodayScheduleCompletions()])
      .then(([scheduleRes, completionRes]) => {
        const saved = scheduleRes.data.schedule || []
        if (saved.length) setRoutine(routineFromSchedule(saved))

        const map = {}
        ;(completionRes.data.completions || []).forEach((item) => {
          map[item.task_name] = item
        })
        setCompletionsByTask(map)
      })
      .finally(() => setLoading(false))
  }, [])

  const updateField = (field, value) => {
    setRoutine((prev) => ({ ...prev, [field]: value }))
  }

  const applyRoutine = async () => {
    const missing = Object.entries(routine).find(([, value]) => !value)
    if (missing) {
      toast.error('Please fill all time fields before applying')
      return
    }

    if (routine.morningStudyStart === routine.morningStudyEnd || routine.collegeStart === routine.collegeEnd || routine.eveningStudyStart === routine.eveningStudyEnd) {
      toast.error('Start and end time cannot be the same')
      return
    }

    setSaving(true)
    try {
      await userAPI.updateSchedule(activitiesFromRoutine(routine))
      toast.success('Time table applied and saved successfully')
    } catch {
      toast.error('Failed to apply time table')
    } finally {
      setSaving(false)
    }
  }

  const checkoutTask = async (taskName, scheduledTime) => {
    if (!taskName || !scheduledTime) return
    setMarkingTask(taskName)
    try {
      const { data } = await userAPI.markScheduleTaskDone({ taskName, scheduledTime })
      if (data?.completion) {
        setCompletionsByTask((prev) => ({ ...prev, [taskName]: data.completion }))
      }
      const isLate = data?.completion?.completion_status === 'late'
      const message = data?.message || `Great! ${taskName} task is done.`
      setCheckoutNotice({ text: message, type: isLate ? 'warning' : 'success' })
      if (isLate) {
        toast.error(message)
      } else {
        toast.success(message)
      }
    } catch {
      setCheckoutNotice({ text: 'Unable to check out this task right now.', type: 'error' })
      toast.error('Unable to check out this task')
    } finally {
      setMarkingTask('')
    }
  }

  const clearCheckoutTask = async (taskName) => {
    if (!taskName) return
    setClearingTask(taskName)
    try {
      const { data } = await userAPI.clearScheduleTaskDone({ taskName })
      if (data?.removed) {
        setCompletionsByTask((prev) => {
          const next = { ...prev }
          delete next[taskName]
          return next
        })
      }
      setCheckoutNotice({ text: data?.message || `${taskName} check-out cleared.`, type: 'info' })
      toast.success(data?.message || `${taskName} check-out cleared.`)
    } catch {
      setCheckoutNotice({ text: 'Unable to clear this check-out right now.', type: 'error' })
      toast.error('Unable to clear this check-out')
    } finally {
      setClearingTask('')
    }
  }

  const activities = activitiesFromRoutine(routine)
  const routineTasks = buildRoutineTasks(routine)
  const totalMins = activities.reduce((sum, item) => sum + (parseInt(item.duration_minutes) || 0), 0)
  const totalHours = (totalMins / 60).toFixed(1)

  const sorted = [...activities].sort((a, b) => (a.scheduled_time || '').localeCompare(b.scheduled_time || ''))

  if (loading) return <div className="shimmer" style={{ height: 400, borderRadius: 16 }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={20} color="#6C63FF" />
          <div>
            <span style={{ fontSize: 14, color: '#8B88CC' }}>Total planned time: </span>
            <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color: totalMins > 1200 ? '#FFB800' : '#00FFB2', fontSize: 16 }}>{totalHours}h / 24h</span>
            <div style={{ fontSize: 11, color: '#8B88CC', marginTop: 2 }}>Daily routine reminders are sent at exact saved times.</div>
          </div>
        </div>
        <button onClick={applyRoutine} className="neon-btn" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }} disabled={saving}>
          <Save size={14} /> {saving ? 'Applying...' : 'Apply Time Table'}
        </button>
      </div>

      {/* Routine Form */}
      <div className="glass-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 14px', color: '#F0EEFF', fontFamily: 'Space Grotesk', fontSize: 16 }}>Daily Routine Setup</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
          {ROUTINE_ROWS.map((row) => (
            <div key={row.key} style={{ display: 'grid', gridTemplateColumns: row.type === 'single' ? '240px 140px' : '240px 140px 30px 140px', gap: 8, alignItems: 'center', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ color: '#F0EEFF', fontSize: 13, fontWeight: 600 }}>{row.label}</div>
              {row.type === 'single' ? (
                <input
                  type="time"
                  value={routine[row.key]}
                  onChange={(e) => updateField(row.key, e.target.value)}
                  style={{ background: '#0D0D14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, color: '#F0EEFF', padding: '6px 10px', fontSize: 12 }}
                />
              ) : (
                <>
                  <input
                    type="time"
                    value={routine[row.startKey]}
                    onChange={(e) => updateField(row.startKey, e.target.value)}
                    style={{ background: '#0D0D14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, color: '#F0EEFF', padding: '6px 10px', fontSize: 12 }}
                  />
                  <div style={{ textAlign: 'center', color: '#8B88CC', fontSize: 12 }}>to</div>
                  <input
                    type="time"
                    value={routine[row.endKey]}
                    onChange={(e) => updateField(row.endKey, e.target.value)}
                    style={{ background: '#0D0D14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, color: '#F0EEFF', padding: '6px 10px', fontSize: 12 }}
                  />
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 14px', color: '#F0EEFF', fontFamily: 'Space Grotesk', fontSize: 16 }}>Routine Check-Out</h3>
        {checkoutNotice.text && (
          <div
            style={{
              marginBottom: 10,
              padding: '10px 12px',
              borderRadius: 8,
              border:
                checkoutNotice.type === 'warning'
                  ? '1px solid rgba(255,184,0,0.35)'
                  : checkoutNotice.type === 'success'
                  ? '1px solid rgba(0,255,178,0.35)'
                  : checkoutNotice.type === 'error'
                  ? '1px solid rgba(255,77,148,0.35)'
                  : '1px solid rgba(0,245,255,0.35)',
              background:
                checkoutNotice.type === 'warning'
                  ? 'rgba(255,184,0,0.12)'
                  : checkoutNotice.type === 'success'
                  ? 'rgba(0,255,178,0.12)'
                  : checkoutNotice.type === 'error'
                  ? 'rgba(255,77,148,0.12)'
                  : 'rgba(0,245,255,0.12)',
              color:
                checkoutNotice.type === 'warning'
                  ? '#FFB800'
                  : checkoutNotice.type === 'success'
                  ? '#00FFB2'
                  : checkoutNotice.type === 'error'
                  ? '#FF4D94'
                  : '#00F5FF',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {checkoutNotice.text}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
          {routineTasks.map((task) => {
            const completion = completionsByTask[task.taskName]
            const done = Boolean(completion)
            const color = statusColor(completion?.completion_status)

            return (
              <div key={task.taskName} style={{ display: 'grid', gridTemplateColumns: '1fr 220px 170px 170px', alignItems: 'center', gap: 10, border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 12px', background: 'rgba(255,255,255,0.02)' }}>
                <div>
                  <div style={{ color: '#F0EEFF', fontSize: 13, fontWeight: 600 }}>{task.taskName}</div>
                  <div style={{ color: '#8B88CC', fontSize: 11 }}>Scheduled: {task.displayTime}</div>
                </div>

                <div>
                  {done ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color, fontSize: 12, fontWeight: 700 }}>
                      <CheckCircle2 size={14} /> {statusLabel(completion.completion_status)}
                    </span>
                  ) : (
                    <span style={{ color: '#8B88CC', fontSize: 12 }}>Not checked yet</span>
                  )}
                </div>

                <button
                  onClick={() => checkoutTask(task.taskName, task.scheduledTime)}
                  disabled={markingTask === task.taskName || clearingTask === task.taskName}
                  style={{
                    background: done ? 'rgba(0,255,178,0.14)' : 'rgba(108,99,255,0.14)',
                    border: `1px solid ${done ? 'rgba(0,255,178,0.35)' : 'rgba(108,99,255,0.35)'}`,
                    borderRadius: 8,
                    color: done ? '#00FFB2' : '#B6B1FF',
                    cursor: 'pointer',
                    padding: '8px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {markingTask === task.taskName ? 'Checking...' : done ? 'Checked Out (Tap Again)' : 'Check Out Task'}
                </button>

                <button
                  onClick={() => clearCheckoutTask(task.taskName)}
                  disabled={!done || clearingTask === task.taskName || markingTask === task.taskName}
                  style={{
                    background: done ? 'rgba(255,77,148,0.12)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${done ? 'rgba(255,77,148,0.35)' : 'rgba(255,255,255,0.1)'}`,
                    borderRadius: 8,
                    color: done ? '#FF4D94' : '#6A688F',
                    cursor: done ? 'pointer' : 'not-allowed',
                    padding: '8px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {clearingTask === task.taskName ? 'Clearing...' : 'Clear Check-Out'}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* 24-hour visual timeline */}
      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ fontSize: 12, color: '#8B88CC', marginBottom: 10 }}>24-Hour Timeline Preview</div>
        <div style={{ height: 36, background: 'rgba(255,255,255,0.04)', borderRadius: 8, position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)' }}>
          {sorted.map((a, i) => {
            const [h, m] = (a.scheduled_time || '00:00').split(':').map(Number)
            const start = ((h * 60 + m) / 1440) * 100
            const width = Math.min(((parseInt(a.duration_minutes) || 0) / 1440) * 100, 100 - start)
            const color = a.activity_type === 'sleep' ? '#6C63FF' : a.activity_type === 'meal' ? '#FFB800' : a.activity_type === 'class' ? '#00F5FF' : a.activity_type === 'study' ? '#00FFB2' : '#8B88CC'
            return width > 0 ? (
              <div key={i} title={`${a.activity_name} (${a.scheduled_time}, ${a.duration_minutes}m)`} style={{ position: 'absolute', left: `${start}%`, width: `${width}%`, height: '100%', background: color, opacity: 0.7, minWidth: 2 }} />
            ) : null
          })}
          {/* Hour markers */}
          {[0, 6, 12, 18, 24].map(h => (
            <div key={h} style={{ position: 'absolute', left: `${(h / 24) * 100}%`, top: '50%', transform: 'translateY(-50%)', width: 1, height: '60%', background: 'rgba(255,255,255,0.2)' }} />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          {['12am', '6am', '12pm', '6pm', '12am'].map(t => <span key={t} style={{ fontSize: 10, color: '#4A4870' }}>{t}</span>)}
        </div>
      </div>
    </div>
  )
}
