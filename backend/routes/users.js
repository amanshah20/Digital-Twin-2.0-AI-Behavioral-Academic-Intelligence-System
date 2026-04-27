const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const auth = require('../middleware/auth');

function pushInAppNotification(req, userId, type, message) {
  db.prepare('INSERT INTO notifications (user_id, type, message, is_read) VALUES (?,?,?,0)').run(userId, type, message);
  const io = req.app.get('io');
  if (io) io.to(`user_${userId}`).emit('notification_new', { type, message });
}

function timeToMinutes(time) {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return 0;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function getCompletionStatus(scheduledTime, completedTime) {
  const scheduled = timeToMinutes(scheduledTime);
  const completed = timeToMinutes(completedTime);
  if (completed <= scheduled) return completed === scheduled ? 'on_time' : 'early';
  return 'late';
}

function buildCheckoutMessage(taskName, status) {
  if (status === 'late') {
    return `You are late. ${taskName} was out of time and it may affect your daily routine.`;
  }
  if (status === 'early') {
    return `Great! ${taskName} task is done early. Keep this consistency.`;
  }
  return `Great! ${taskName} task is done on time.`;
}

const storage = multer.diskStorage({
  destination: process.env.UPLOAD_DIR || './uploads',
  filename: (req, file, cb) => cb(null, uuidv4() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/users/profile
router.get('/profile', auth, (req, res) => {
  const user = db.prepare('SELECT id, name, email, avatar_url, created_at, last_login FROM users WHERE id = ?').get(req.user.id);
  const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id);
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id = ?').all(req.user.id);
  const trustScore = db.prepare('SELECT * FROM trust_scores WHERE user_id = ?').get(req.user.id);
  const prefs = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(req.user.id);
  const socialMedia = db.prepare('SELECT * FROM social_media_config WHERE user_id = ?').all(req.user.id);
  const achievements = db.prepare('SELECT * FROM achievements WHERE user_id = ?').all(req.user.id);
  res.json({ user, profile, subjects, trustScore, prefs, socialMedia, achievements });
});

// PUT /api/users/profile
router.put('/profile', auth, (req, res) => {
  const { name, profile } = req.body;
  if (name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  if (profile) {
    const p = profile;
    db.prepare(`UPDATE student_profiles SET date_of_birth=?, gender=?, phone=?, city=?, state=?, country=?, timezone=?,
      institution=?, degree=?, specialization=?, semester=?, academic_year=?, student_id=?, graduation_year=?,
      study_mode=?, preferred_study_time=?, pomodoro_enabled=?, pomodoro_duration=?, revision_frequency=?,
      study_environment=?, avg_sleep_hours=?, exercise_days=?, diet_type=?, stress_baseline=?, exam_anxiety=?
      WHERE user_id=?`).run(
      p.dateOfBirth, p.gender, p.phone, p.city, p.state, p.country, p.timezone,
      p.institution, p.degree, p.specialization, p.semester, p.academicYear, p.studentId, p.graduationYear,
      p.studyMode, p.preferredStudyTime, p.pomodoroEnabled ? 1 : 0, p.pomodoroDuration, p.revisionFrequency,
      p.studyEnvironment, p.avgSleepHours, p.exerciseDays, p.dietType, p.stressBaseline, p.examAnxiety,
      req.user.id
    );
  }
  res.json({ success: true });
});

// PUT /api/users/avatar
router.put('/avatar', auth, upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const avatarUrl = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, req.user.id);
  res.json({ success: true, avatarUrl });
});

// GET /api/users/subjects
router.get('/subjects', auth, (req, res) => {
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id = ?').all(req.user.id);
  res.json({ subjects });
});

// POST /api/users/subjects
router.post('/subjects', auth, (req, res) => {
  const { subject_name, credits, current_grade, attendance_pct, assignment_completion } = req.body;
  const result = db.prepare('INSERT INTO academic_subjects (user_id, subject_name, credits, current_grade, attendance_pct, assignment_completion) VALUES (?,?,?,?,?,?)').run(req.user.id, subject_name, credits, current_grade, attendance_pct, assignment_completion);
  res.json({ success: true, id: result.lastInsertRowid });
});

// PUT /api/users/subjects/:id
router.put('/subjects/:id', auth, (req, res) => {
  const { subject_name, credits, current_grade, attendance_pct, assignment_completion } = req.body;
  db.prepare('UPDATE academic_subjects SET subject_name=?, credits=?, current_grade=?, attendance_pct=?, assignment_completion=? WHERE id=? AND user_id=?').run(subject_name, credits, current_grade, attendance_pct, assignment_completion, req.params.id, req.user.id);
  res.json({ success: true });
});

// DELETE /api/users/subjects/:id
router.delete('/subjects/:id', auth, (req, res) => {
  db.prepare('DELETE FROM academic_subjects WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// GET /api/users/schedule
router.get('/schedule', auth, (req, res) => {
  const schedule = db.prepare('SELECT * FROM activity_schedule WHERE user_id = ? ORDER BY scheduled_time').all(req.user.id);
  res.json({ schedule });
});

// PUT /api/users/schedule
router.put('/schedule', auth, (req, res) => {
  const activities = Array.isArray(req.body.activities) ? req.body.activities : [];
  db.prepare('DELETE FROM activity_schedule WHERE user_id = ?').run(req.user.id);
  const insert = db.prepare('INSERT INTO activity_schedule (user_id, activity_type, activity_name, scheduled_time, duration_minutes, is_optional) VALUES (?,?,?,?,?,?)');
  activities.forEach(a => insert.run(req.user.id, a.activity_type, a.activity_name, a.scheduled_time, a.duration_minutes, a.is_optional ? 1 : 0));

  const total = activities.length;
  const msg = total > 0
    ? `Schedule applied successfully. ${total} tasks scheduled. You will get reminder and missed-task alerts on time.`
    : 'Schedule cleared. Add activities to receive reminders.';
  pushInAppNotification(req, req.user.id, 'SUCCESS', msg);

  res.json({ success: true });
});

// GET /api/users/schedule/completions/today
router.get('/schedule/completions/today', auth, (req, res) => {
  const completions = db
    .prepare("SELECT task_name, scheduled_time, completion_status, completed_at, log_date FROM routine_task_logs WHERE user_id = ? AND log_date = date('now', 'localtime')")
    .all(req.user.id);
  res.json({ completions });
});

// POST /api/users/schedule/completions
router.post('/schedule/completions', auth, (req, res) => {
  const { taskName, scheduledTime } = req.body || {};
  if (!taskName || !scheduledTime) {
    return res.status(400).json({ error: 'taskName and scheduledTime are required' });
  }

  const now = db.prepare("SELECT strftime('%H:%M','now','localtime') as nowTime, datetime('now','localtime') as nowDateTime, date('now','localtime') as today").get();
  const status = getCompletionStatus(scheduledTime, now.nowTime);

  const existing = db
    .prepare('SELECT task_name, scheduled_time, completion_status, completed_at, log_date FROM routine_task_logs WHERE user_id = ? AND task_name = ? AND log_date = ?')
    .get(req.user.id, taskName, now.today);

  if (existing) {
    return res.json({
      success: true,
      alreadyCompleted: true,
      completion: existing,
      message: `You already checked out ${taskName} for today.`,
    });
  }

  db.prepare('INSERT INTO routine_task_logs (user_id, task_name, scheduled_time, completion_status, completed_at, log_date) VALUES (?,?,?,?,?,?)')
    .run(req.user.id, taskName, scheduledTime, status, now.nowDateTime, now.today);

  const completion = db
    .prepare('SELECT task_name, scheduled_time, completion_status, completed_at, log_date FROM routine_task_logs WHERE user_id = ? AND task_name = ? AND log_date = ?')
    .get(req.user.id, taskName, now.today);

  const checkoutMessage = buildCheckoutMessage(taskName, status);

  pushInAppNotification(req, req.user.id, status === 'late' ? 'WARNING' : 'SUCCESS', checkoutMessage);

  return res.json({
    success: true,
    alreadyCompleted: false,
    completion,
    message: checkoutMessage,
  });
});

// DELETE /api/users/schedule/completions
router.delete('/schedule/completions', auth, (req, res) => {
  const { taskName } = req.body || {};
  if (!taskName) {
    return res.status(400).json({ error: 'taskName is required' });
  }

  const now = db.prepare("SELECT date('now','localtime') as today").get();
  const existing = db
    .prepare('SELECT id FROM routine_task_logs WHERE user_id = ? AND task_name = ? AND log_date = ?')
    .get(req.user.id, taskName, now.today);

  if (!existing) {
    return res.json({ success: true, removed: false, message: `${taskName} was not checked out today.` });
  }

  db.prepare('DELETE FROM routine_task_logs WHERE user_id = ? AND task_name = ? AND log_date = ?')
    .run(req.user.id, taskName, now.today);

  pushInAppNotification(req, req.user.id, 'INFO', `${taskName} check-out was cleared.`);

  return res.json({ success: true, removed: true, message: `${taskName} check-out cleared successfully.` });
});

// GET /api/users/preferences
router.get('/preferences', auth, (req, res) => {
  const prefs = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(req.user.id);
  res.json({ preferences: prefs });
});

// PUT /api/users/preferences
router.put('/preferences', auth, (req, res) => {
  const p = req.body;
  db.prepare('INSERT OR REPLACE INTO notification_preferences VALUES (?,?,?,?,?,?,?,?)').run(req.user.id, p.email_alerts ? 1 : 0, p.inapp_alerts ? 1 : 0, p.social_limit_hours, p.attendance_threshold, p.burnout_threshold, p.revision_overdue_days, p.weekly_summary ? 1 : 0);
  res.json({ success: true });
});

module.exports = router;
