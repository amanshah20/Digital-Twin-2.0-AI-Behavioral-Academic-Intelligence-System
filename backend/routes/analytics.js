const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');
const {
  sendTaskCreated,
  sendTaskReminder,
  sendTaskMissed,
  sendTaskCompleted,
} = require('../services/emailService');

function normalizeTime(value) {
  if (!/^\d{2}:\d{2}$/.test(String(value || ''))) return null;
  return value;
}

function resolveTaskSchedule(scheduleType, scheduledDate) {
  const type = ['today', 'tomorrow', 'custom'].includes(scheduleType) ? scheduleType : 'today';
  const now = new Date();
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  const today = localNow.toISOString().slice(0, 10);

  if (type === 'today') return { type, date: today };
  if (type === 'tomorrow') {
    const tomorrowDate = new Date(localNow.getTime() + 86400000).toISOString().slice(0, 10);
    return { type, date: tomorrowDate };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(scheduledDate || ''))) return null;
  return { type, date: scheduledDate };
}

function getTaskStatusForDateTime(taskDate, taskTime) {
  const now = db.prepare("SELECT date('now','localtime') as today, strftime('%H:%M','now','localtime') as nowTime").get();
  if (taskDate < now.today) return 'pending';
  if (taskDate === now.today && taskTime < now.nowTime) return 'pending';
  if (taskDate === now.today) return 'today';
  return 'upcoming';
}

function refreshPendingTasks(userId) {
  db.prepare(
    "UPDATE memory_tasks SET status='today', updated_at=datetime('now','localtime') WHERE user_id=? AND status!='completed' AND due_date = date('now','localtime') AND due_time >= strftime('%H:%M','now','localtime')"
  ).run(userId);

  db.prepare(
    "UPDATE memory_tasks SET status='upcoming', updated_at=datetime('now','localtime') WHERE user_id=? AND status!='completed' AND due_date > date('now','localtime')"
  ).run(userId);

  db.prepare(
    "UPDATE memory_tasks SET status='pending', updated_at=datetime('now','localtime') WHERE user_id=? AND status!='completed' AND (due_date < date('now','localtime') OR (due_date = date('now','localtime') AND due_time < strftime('%H:%M','now','localtime')))"
  ).run(userId);
}

// ====== ANALYTICS ======
router.get('/dashboard', auth, (req, res) => {
  const userId = req.user.id;
  const today = new Date().toISOString().split('T')[0];

  refreshPendingTasks(userId);
  
  const latestPrediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(userId);
  const todayLog = db.prepare("SELECT * FROM daily_logs WHERE user_id=? AND date=?").get(userId, today);
  const trustScore = db.prepare('SELECT * FROM trust_scores WHERE user_id=?').get(userId);
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id=?').all(userId);
  const unreadNotifs = db.prepare("SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0").get(userId);
  const todaySessions = db.prepare("SELECT * FROM study_sessions WHERE user_id=? AND date(start_time)=?").all(userId, today);
  const overdueRevisions = db.prepare("SELECT COUNT(*) as cnt FROM revision_tracker WHERE user_id=? AND next_due < date('now') AND status != 'up_to_date'").get(userId);
  const taskSummary = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN status='today' THEN 1 ELSE 0 END) as due_today,
      SUM(CASE WHEN status='upcoming' THEN 1 ELSE 0 END) as upcoming
    FROM memory_tasks
    WHERE user_id=?
  `).get(userId);
  const recentMoods = db.prepare("SELECT mood_score FROM daily_logs WHERE user_id=? ORDER BY date DESC LIMIT 7").all(userId);
  const avgMood = recentMoods.length ? recentMoods.reduce((a, m) => a + m.mood_score, 0) / recentMoods.length : 6;
  
  const totalStudyToday = todaySessions.reduce((acc, s) => {
    if (s.end_time) return acc + (new Date(s.end_time) - new Date(s.start_time)) / 60000;
    return acc;
  }, 0);
  
  const avgFocusToday = todaySessions.length ? todaySessions.reduce((a, s) => a + (s.focus_score || 70), 0) / todaySessions.length : 0;

  res.json({
    prediction: latestPrediction,
    todayLog,
    trustScore,
    subjects,
    unreadNotifications: unreadNotifs.cnt,
    todaySessions,
    focusScore: Math.round(avgFocusToday),
    studyMinutesToday: Math.round(totalStudyToday),
    overdueRevisions: overdueRevisions.cnt,
    taskSummary: {
      total: taskSummary?.total || 0,
      pending: taskSummary?.pending || 0,
      completed: taskSummary?.completed || 0,
      dueToday: taskSummary?.due_today || 0,
      upcoming: taskSummary?.upcoming || 0,
    },
    avgMood: Math.round(avgMood * 10) / 10,
  });
});

router.get('/performance-trend', auth, (req, res) => {
  const userId = req.user.id;
  const days = parseInt(req.query.days) || 30;
  const predictions = db.prepare("SELECT date(created_at) as date, predicted_gpa, burnout_risk, risk_level FROM predictions WHERE user_id=? AND created_at >= date('now',?) ORDER BY created_at").all(userId, `-${days} days`);
  const moods = db.prepare("SELECT date, mood_score, energy_level FROM daily_logs WHERE user_id=? AND date >= date('now',?) ORDER BY date").all(userId, `-${days} days`);
  const sessions = db.prepare("SELECT date(start_time) as date, AVG(focus_score) as avg_focus FROM study_sessions WHERE user_id=? AND start_time >= date('now',?) GROUP BY date(start_time) ORDER BY date").all(userId, `-${days} days`);
  res.json({ predictions, moods, sessions });
});

router.get('/productivity-windows', auth, (req, res) => {
  const sessions = db.prepare("SELECT strftime('%H', start_time) as hour, AVG(focus_score) as avg_focus, COUNT(*) as count FROM study_sessions WHERE user_id=? AND focus_score IS NOT NULL GROUP BY hour ORDER BY hour").all(req.user.id);
  res.json({ sessions });
});

module.exports.analyticsRouter = router;

// ====== NOTIFICATIONS ======
const notifRouter = express.Router();

notifRouter.get('/', auth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;
  const notifications = db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(req.user.id, limit, offset);
  const total = db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=?').get(req.user.id);
  res.json({ notifications, total: total.cnt });
});

notifRouter.get('/unread-count', auth, (req, res) => {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id=? AND is_read=0').get(req.user.id);
  res.json({ count: count.cnt });
});

notifRouter.put('/:id/read', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

notifRouter.put('/read-all', auth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.user.id);
  res.json({ success: true });
});

notifRouter.delete('/:id', auth, (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports.notifRouter = notifRouter;

// ====== SOCIAL MEDIA ======
const socialRouter = express.Router();

socialRouter.post('/log', auth, (req, res) => {
  const { platform, minutes_used, detected_content_type } = req.body;
  const today = new Date().toISOString().split('T')[0];
  db.prepare('INSERT INTO social_media_usage (user_id, date, platform, minutes_used, detected_content_type) VALUES (?,?,?,?,?)').run(req.user.id, today, platform, minutes_used, detected_content_type);
  res.json({ success: true });
});

socialRouter.get('/today', auth, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const usage = db.prepare("SELECT platform, SUM(minutes_used) as total FROM social_media_usage WHERE user_id=? AND date=? GROUP BY platform").all(req.user.id, today);
  const config = db.prepare('SELECT * FROM social_media_config WHERE user_id=?').all(req.user.id);
  res.json({ usage, config });
});

socialRouter.get('/analytics', auth, (req, res) => {
  const days = parseInt(req.query.days) || 30;
  const daily = db.prepare("SELECT date, platform, SUM(minutes_used) as total FROM social_media_usage WHERE user_id=? AND date >= date('now',?) GROUP BY date, platform ORDER BY date").all(req.user.id, `-${days} days`);
  const byPlatform = db.prepare("SELECT platform, SUM(minutes_used) as total FROM social_media_usage WHERE user_id=? AND date >= date('now',?) GROUP BY platform ORDER BY total DESC").all(req.user.id, `-${days} days`);
  res.json({ daily, byPlatform });
});

module.exports.socialRouter = socialRouter;

// ====== REVISION ======
const revisionRouter = express.Router();

revisionRouter.get('/topics', auth, (req, res) => {
  const topics = db.prepare('SELECT * FROM revision_tracker WHERE user_id=? ORDER BY next_due ASC').all(req.user.id);
  res.json({ topics });
});

revisionRouter.post('/topics', auth, (req, res) => {
  const { subject, topic, difficulty_rating = 3, notes = '' } = req.body;
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const result = db.prepare("INSERT INTO revision_tracker (user_id, subject, topic, next_due, status, difficulty_rating, notes) VALUES (?,?,?,?,'not_started',?,?)").run(req.user.id, subject, topic, tomorrow, difficulty_rating, notes);
  res.json({ success: true, id: result.lastInsertRowid });
});

revisionRouter.put('/topics/:id/revised', auth, (req, res) => {
  const topic = db.prepare('SELECT * FROM revision_tracker WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!topic) return res.status(404).json({ error: 'Topic not found' });
  
  const intervals = [1, 3, 7, 14, 30, 60];
  const nextInterval = intervals[Math.min(topic.revision_count, intervals.length - 1)];
  const nextDue = new Date(Date.now() + nextInterval * 86400000).toISOString().split('T')[0];
  const today = new Date().toISOString().split('T')[0];
  
  db.prepare("UPDATE revision_tracker SET last_revised=?, next_due=?, revision_count=revision_count+1, status='up_to_date' WHERE id=?").run(today, nextDue, topic.id);
  res.json({ success: true, nextDue });
});

revisionRouter.get('/due-today', auth, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const topics = db.prepare("SELECT * FROM revision_tracker WHERE user_id=? AND next_due <= ? ORDER BY next_due ASC").all(req.user.id, today);
  res.json({ topics });
});

revisionRouter.get('/tasks', auth, (req, res) => {
  refreshPendingTasks(req.user.id);

  const tasks = db.prepare(`
    SELECT
      id,
      user_id,
      heading as task_heading,
      activity_type as task_name,
      description,
      due_date as scheduled_date,
      due_time as scheduled_time,
      status,
      completed_at,
      reminder_sent_at,
      pending_notified_at as missed_notified_at,
      created_at,
      updated_at
    FROM memory_tasks
    WHERE user_id=?
    ORDER BY due_date ASC, due_time ASC, id DESC
  `).all(req.user.id);
  const summary = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status='today' THEN 1 ELSE 0 END) as due_today,
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status='upcoming' THEN 1 ELSE 0 END) as upcoming,
      SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
    FROM memory_tasks
    WHERE user_id=?
  `).get(req.user.id);

  res.json({
    tasks,
    summary: {
      total: summary?.total || 0,
      dueToday: summary?.due_today || 0,
      pending: summary?.pending || 0,
      upcoming: summary?.upcoming || 0,
      completed: summary?.completed || 0,
    },
  });
});

revisionRouter.post('/tasks', auth, async (req, res) => {
  const {
    task_heading,
    task_name,
    description,
    schedule_type = 'today',
    scheduled_date,
    scheduled_time,
  } = req.body || {};

  if (!task_heading || !task_name || !description) {
    return res.status(400).json({ error: 'Task heading, task name, and description are required.' });
  }

  const validTime = normalizeTime(scheduled_time);
  if (!validTime) {
    return res.status(400).json({ error: 'Scheduled time is required in HH:MM format.' });
  }

  const resolvedSchedule = resolveTaskSchedule(schedule_type, scheduled_date);
  if (!resolvedSchedule) {
    return res.status(400).json({ error: 'For custom schedule, provide a valid date in YYYY-MM-DD format.' });
  }

  const status = getTaskStatusForDateTime(resolvedSchedule.date, validTime);
  const insert = db.prepare(`
    INSERT INTO memory_tasks (
      user_id, heading, activity_type, description, due_date, due_time, status, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'))
  `).run(
    req.user.id,
    task_heading.trim(),
    task_name.trim(),
    description.trim(),
    resolvedSchedule.date,
    validTime,
    status,
  );

  const createdTask = db.prepare(`
    SELECT
      id,
      user_id,
      heading as task_heading,
      activity_type as task_name,
      description,
      due_date as scheduled_date,
      due_time as scheduled_time,
      status,
      completed_at,
      reminder_sent_at,
      pending_notified_at as missed_notified_at,
      created_at,
      updated_at
    FROM memory_tasks
    WHERE id=? AND user_id=?
  `).get(insert.lastInsertRowid, req.user.id);
  const user = db.prepare('SELECT id, name, email FROM users WHERE id=?').get(req.user.id);
  const prefs = db.prepare('SELECT email_alerts, inapp_alerts FROM notification_preferences WHERE user_id=?').get(req.user.id) || { email_alerts: 1, inapp_alerts: 1 };

  const createdMsg = `Task added: ${createdTask.task_name} on ${createdTask.scheduled_date} at ${createdTask.scheduled_time}.`;
  if (prefs.inapp_alerts !== 0) {
    db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(req.user.id, 'INFO', createdMsg);
    const io = req.app.get('io');
    if (io) io.to(`user_${req.user.id}`).emit('notification_new', { type: 'INFO', message: createdMsg });
  }

  if (prefs.email_alerts !== 0 && user?.email) {
    sendTaskCreated(user.email, user.name, createdTask).catch(() => {});
  }

  return res.json({ success: true, task: createdTask, message: 'Task added successfully.' });
});

revisionRouter.post('/tasks/:id/checkout', auth, async (req, res) => {
  refreshPendingTasks(req.user.id);

  const task = db.prepare('SELECT * FROM memory_tasks WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!task) return res.status(404).json({ error: 'Task not found.' });

  if (task.status === 'completed') {
    return res.json({ success: true, alreadyCompleted: true, task, message: 'Task already checked out.' });
  }

  db.prepare("UPDATE memory_tasks SET status='completed', completed_at=datetime('now','localtime'), updated_at=datetime('now','localtime') WHERE id=? AND user_id=?")
    .run(task.id, req.user.id);

  const updatedTask = db.prepare(`
    SELECT
      id,
      user_id,
      heading as task_heading,
      activity_type as task_name,
      description,
      due_date as scheduled_date,
      due_time as scheduled_time,
      status,
      completed_at,
      reminder_sent_at,
      pending_notified_at as missed_notified_at,
      created_at,
      updated_at
    FROM memory_tasks
    WHERE id=? AND user_id=?
  `).get(task.id, req.user.id);
  const doneMsg = `Work done: ${updatedTask.task_name} has been completed.`;

  db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(req.user.id, 'SUCCESS', doneMsg);
  const io = req.app.get('io');
  if (io) io.to(`user_${req.user.id}`).emit('notification_new', { type: 'SUCCESS', message: doneMsg });

  const user = db.prepare('SELECT id, name, email FROM users WHERE id=?').get(req.user.id);
  const prefs = db.prepare('SELECT email_alerts FROM notification_preferences WHERE user_id=?').get(req.user.id) || { email_alerts: 1 };
  if (prefs.email_alerts !== 0 && user?.email) {
    sendTaskCompleted(user.email, user.name, updatedTask).catch(() => {});
  }

  return res.json({ success: true, task: updatedTask, message: doneMsg });
});

revisionRouter.delete('/tasks/:id', auth, (req, res) => {
  db.prepare('DELETE FROM memory_tasks WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

revisionRouter.delete('/topics/:id', auth, (req, res) => {
  db.prepare('DELETE FROM revision_tracker WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports.revisionRouter = revisionRouter;

// ====== ACADEMIC ======
const academicRouter = express.Router();

academicRouter.get('/data', auth, (req, res) => {
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id=?').all(req.user.id);
  const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id=?').get(req.user.id);
  res.json({ subjects, profile });
});

academicRouter.put('/data', auth, (req, res) => {
  const { subjects } = req.body;
  subjects?.forEach(s => {
    if (s.id) db.prepare('UPDATE academic_subjects SET current_grade=?, attendance_pct=?, assignment_completion=? WHERE id=? AND user_id=?').run(s.current_grade, s.attendance_pct, s.assignment_completion, s.id, req.user.id);
  });
  res.json({ success: true });
});

academicRouter.get('/risk-analysis', auth, (req, res) => {
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id=?').all(req.user.id);
  const analysis = subjects.map(s => {
    const risks = [];
    if (s.attendance_pct < 75) risks.push({ type: 'CRITICAL', message: `Attendance at ${s.attendance_pct}% — below minimum requirement` });
    else if (s.attendance_pct < 85) risks.push({ type: 'WARNING', message: `Attendance at ${s.attendance_pct}% — needs improvement` });
    if (s.current_grade < 60) risks.push({ type: 'CRITICAL', message: `Grade at ${s.current_grade}% — failing risk` });
    else if (s.current_grade < 75) risks.push({ type: 'WARNING', message: `Grade at ${s.current_grade}% — below average` });
    if (s.assignment_completion < 60) risks.push({ type: 'WARNING', message: `Assignment completion at ${s.assignment_completion}%` });
    return { ...s, risks, riskLevel: risks.some(r => r.type === 'CRITICAL') ? 'CRITICAL' : risks.length > 0 ? 'WARNING' : 'SAFE' };
  });
  res.json({ analysis });
});

module.exports.academicRouter = academicRouter;

// ====== REPORTS ======
const reportsRouter = express.Router();

reportsRouter.post('/generate', auth, (req, res) => {
  const userId = req.user.id;
  const today = new Date().toISOString().split('T')[0];
  
  const sessions = db.prepare("SELECT * FROM study_sessions WHERE user_id=? AND date(start_time)=?").all(userId, today);
  const moodLog = db.prepare("SELECT * FROM daily_logs WHERE user_id=? AND date=?").get(userId, today);
  const prediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(userId);
  
  const focusMins = sessions.reduce((acc, s) => {
    if (s.end_time) return acc + (new Date(s.end_time) - new Date(s.start_time)) / 60000 * (s.focus_score / 100);
    return acc;
  }, 0);
  const totalMins = sessions.reduce((acc, s) => {
    if (s.end_time) return acc + (new Date(s.end_time) - new Date(s.start_time)) / 60000;
    return acc;
  }, 0);
  const tabSwitches = sessions.reduce((acc, s) => acc + (s.tab_switches || 0), 0);
  const prodScore = totalMins > 0 ? Math.round(focusMins / totalMins * 100) : 50;
  
  const recommendations = JSON.stringify([
    focusMins < 60 ? 'Increase focused study time — aim for 2+ hours daily' : 'Good study focus today!',
    tabSwitches > 10 ? 'Reduce tab switching during study sessions' : 'Excellent focus discipline!',
    moodLog?.mood_score < 5 ? 'Low mood detected — prioritize rest and self-care' : 'Positive mood supporting performance',
  ]);

  const existing = db.prepare("SELECT id FROM dna_reports WHERE user_id=? AND report_date=?").get(userId, today);
  let reportId;
  if (existing) {
    db.prepare("UPDATE dna_reports SET productivity_score=?, focus_time_minutes=?, distraction_time_minutes=?, mood_avg=?, tab_switches=?, risk_trend=?, recommendations=? WHERE id=?")
      .run(prodScore, Math.round(focusMins), Math.round(totalMins - focusMins), moodLog?.mood_score || 6, tabSwitches, prediction?.risk_level || 'MEDIUM', recommendations, existing.id);
    reportId = existing.id;
  } else {
    const result = db.prepare("INSERT INTO dna_reports (user_id, report_date, productivity_score, focus_time_minutes, distraction_time_minutes, mood_avg, tab_switches, risk_trend, recommendations) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(userId, today, prodScore, Math.round(focusMins), Math.round(totalMins - focusMins), moodLog?.mood_score || 6, tabSwitches, prediction?.risk_level || 'MEDIUM', recommendations);
    reportId = result.lastInsertRowid;
  }

  const report = db.prepare('SELECT * FROM dna_reports WHERE id=?').get(reportId);
  res.json({ success: true, report });
});

reportsRouter.get('/history', auth, (req, res) => {
  const reports = db.prepare('SELECT * FROM dna_reports WHERE user_id=? ORDER BY report_date DESC LIMIT 30').all(req.user.id);
  res.json({ reports });
});

reportsRouter.get('/:id', auth, (req, res) => {
  const report = db.prepare('SELECT * FROM dna_reports WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json({ report });
});

module.exports.reportsRouter = reportsRouter;
