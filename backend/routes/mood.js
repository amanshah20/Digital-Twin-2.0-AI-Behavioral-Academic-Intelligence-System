const express = require('express');
const router = express.Router();
const db = require('../db/database');
const auth = require('../middleware/auth');

// POST /api/mood/log
router.post('/log', auth, (req, res) => {
  const { mood_score, mood_label, energy_level, notes, camera_detected_emotion, voice_detected_tone, sleep_hours, sleep_quality } = req.body;
  const today = new Date().toISOString().split('T')[0];
  const existing = db.prepare("SELECT id FROM daily_logs WHERE user_id=? AND date=?").get(req.user.id, today);
  if (existing) {
    db.prepare("UPDATE daily_logs SET mood_score=?, mood_label=?, energy_level=?, notes=?, camera_detected_emotion=?, voice_detected_tone=? WHERE id=?")
      .run(mood_score, mood_label, energy_level, notes, camera_detected_emotion, voice_detected_tone, existing.id);
  } else {
    db.prepare("INSERT INTO daily_logs (user_id, date, mood_score, mood_label, energy_level, notes, camera_detected_emotion, voice_detected_tone, sleep_hours, sleep_quality) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(req.user.id, today, mood_score, mood_label, energy_level, notes, camera_detected_emotion, voice_detected_tone, sleep_hours, sleep_quality);
  }
  res.json({ success: true });
});

// GET /api/mood/today
router.get('/today', auth, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const log = db.prepare("SELECT * FROM daily_logs WHERE user_id=? AND date=?").get(req.user.id, today);
  res.json({ log });
});

// GET /api/mood/history
router.get('/history', auth, (req, res) => {
  const days = parseInt(req.query.days) || 30;
  const logs = db.prepare("SELECT * FROM daily_logs WHERE user_id=? AND date >= date('now', ?) ORDER BY date ASC").all(req.user.id, `-${days} days`);
  res.json({ logs });
});

// GET /api/mood/analytics
router.get('/analytics', auth, (req, res) => {
  const moodHistory = db.prepare("SELECT date, mood_score, energy_level FROM daily_logs WHERE user_id=? AND date >= date('now','-30 days') ORDER BY date").all(req.user.id);
  const predictions = db.prepare("SELECT date(created_at) as date, predicted_gpa FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 30").all(req.user.id);
  
  // Calculate burnout
  const recentMoods = db.prepare("SELECT mood_score FROM daily_logs WHERE user_id=? ORDER BY date DESC LIMIT 7").all(req.user.id);
  const avgMood = recentMoods.length ? recentMoods.reduce((a,m) => a + m.mood_score, 0) / recentMoods.length : 6;
  const profile = db.prepare("SELECT avg_sleep_hours, exercise_days FROM student_profiles WHERE user_id=?").get(req.user.id);
  const recentSessions = db.prepare("SELECT SUM((julianday(end_time)-julianday(start_time))*24) as total FROM study_sessions WHERE user_id=? AND end_time IS NOT NULL AND date(start_time) >= date('now','-7 days')").get(req.user.id);
  
  const studyAvg = (recentSessions?.total || 21) / 7;
  const sleepAvg = profile?.avg_sleep_hours || 7;
  const exerciseDays = profile?.exercise_days || 3;
  const lowMoodDays = recentMoods.filter(m => m.mood_score <= 3).length;
  
  const burnout = Math.max(0, Math.min(100,
    (lowMoodDays * 15) + (Math.max(0, studyAvg - 10) * 10) + (Math.max(0, 6 - sleepAvg) * 20) - (exerciseDays * 5)
  ));

  res.json({ moodHistory, predictions, burnoutScore: Math.round(burnout), avgMood: Math.round(avgMood * 10) / 10 });
});

module.exports = router;
