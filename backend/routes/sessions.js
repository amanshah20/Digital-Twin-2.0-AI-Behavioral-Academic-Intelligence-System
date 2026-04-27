const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');

// POST /api/sessions/start
router.post('/start', auth, (req, res) => {
  const { subject, session_type = 'pomodoro' } = req.body;
  const result = db.prepare('INSERT INTO study_sessions (user_id, start_time, subject, session_type) VALUES (?,CURRENT_TIMESTAMP,?,?)').run(req.user.id, subject, session_type);
  res.json({ success: true, sessionId: result.lastInsertRowid });
});

// PUT /api/sessions/:id/end
router.put('/:id/end', auth, (req, res) => {
  const { focus_score, tab_switches, distractions_count, pomodoro_count } = req.body;
  db.prepare('UPDATE study_sessions SET end_time=CURRENT_TIMESTAMP, focus_score=?, tab_switches=?, distractions_count=?, pomodoro_count=? WHERE id=? AND user_id=?')
    .run(focus_score || 70, tab_switches || 0, distractions_count || 0, pomodoro_count || 0, req.params.id, req.user.id);
  const session = db.prepare('SELECT * FROM study_sessions WHERE id=?').get(req.params.id);
  res.json({ success: true, session });
});

// GET /api/sessions/history
router.get('/history', auth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;
  const sessions = db.prepare('SELECT * FROM study_sessions WHERE user_id=? ORDER BY start_time DESC LIMIT ? OFFSET ?').all(req.user.id, limit, offset);
  const total = db.prepare('SELECT COUNT(*) as cnt FROM study_sessions WHERE user_id=?').get(req.user.id);
  res.json({ sessions, total: total.cnt, page, limit });
});

// GET /api/sessions/today
router.get('/today', auth, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const sessions = db.prepare("SELECT * FROM study_sessions WHERE user_id=? AND date(start_time)=?").all(req.user.id, today);
  const totalFocus = sessions.reduce((acc, s) => {
    if (s.end_time) {
      const dur = (new Date(s.end_time) - new Date(s.start_time)) / 60000;
      return acc + dur * (s.focus_score / 100);
    }
    return acc;
  }, 0);
  res.json({ sessions, totalFocusMinutes: Math.round(totalFocus) });
});

// POST /api/sessions/:id/tab-switch
router.post('/:id/tab-switch', auth, (req, res) => {
  const { from_url, to_url, category } = req.body;
  db.prepare('INSERT INTO tab_switch_logs (session_id, timestamp, from_url, to_url, category) VALUES (?,CURRENT_TIMESTAMP,?,?,?)').run(req.params.id, from_url, to_url, category);
  db.prepare('UPDATE study_sessions SET tab_switches = tab_switches + 1 WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// POST /api/sessions/:id/browser-activity
router.post('/:id/browser-activity', auth, (req, res) => {
  const { url, domain, category, duration_seconds, is_study_related, content_flag } = req.body;
  db.prepare('INSERT INTO browser_activity (user_id, session_id, url, domain, category, duration_seconds, is_study_related, content_flag, timestamp) VALUES (?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)').run(req.user.id, req.params.id, url, domain, category, duration_seconds, is_study_related ? 1 : 0, content_flag);
  if (!is_study_related) db.prepare('UPDATE study_sessions SET distractions_count = distractions_count + 1 WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
