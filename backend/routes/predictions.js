const express = require('express');
const router = express.Router();
const axios = require('axios');
const db = require('../db/database');
const auth = require('../middleware/auth');
const { sendSimulationResult } = require('../services/emailService');

const SIM_KEYS = ['attendance', 'study_hours', 'assignment_completion', 'social_media_hours', 'sleep_hours', 'mood_avg', 'exercise_days'];

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function sanitizeSimulationInput(raw = {}) {
  return {
    attendance: clamp(Number(raw.attendance ?? 80), 0, 100),
    study_hours: clamp(Number(raw.study_hours ?? 4), 0, 16),
    assignment_completion: clamp(Number(raw.assignment_completion ?? 78), 0, 100),
    social_media_hours: clamp(Number(raw.social_media_hours ?? 2.5), 0, 12),
    sleep_hours: clamp(Number(raw.sleep_hours ?? 7), 3, 12),
    mood_avg: clamp(Number(raw.mood_avg ?? 6.5), 1, 10),
    exercise_days: clamp(Number(raw.exercise_days ?? 3), 0, 7),
  };
}

function riskLabelFromScore(score) {
  if (score >= 75) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  return 'LOW';
}

function calculateBurnoutRisk(payload) {
  const study = Number(payload.study_hours || 0);
  const sleep = Number(payload.sleep_hours || 0);
  const mood = Number(payload.mood_avg || 0);
  const social = Number(payload.social_media_hours || 0);
  const exercise = Number(payload.exercise_days || 0);

  const studyPressure = Math.max(0, study - 6) * 8;
  const sleepDebt = Math.max(0, 7 - sleep) * 12;
  const lowMood = Math.max(0, 6.5 - mood) * 7;
  const socialOveruse = Math.max(0, social - 2.5) * 6;
  const healthySleepBonus = Math.max(0, sleep - 7) * 2;
  const exerciseBonus = Math.min(exercise, 7) * 3;

  const raw = 12 + studyPressure + sleepDebt + lowMood + socialOveruse - healthySleepBonus - exerciseBonus;
  return clamp(Math.round(raw), 0, 100);
}

function calculateDistractionImpact(payload) {
  const social = Number(payload.social_media_hours || 0);
  const study = Number(payload.study_hours || 0);
  if (study <= 0) return 80;
  const ratio = social / (social + study);
  return clamp(Math.round(ratio * 100 * 1.2), 0, 100);
}

function calculateMemoryRetentionRisk(payload) {
  const sleep = Number(payload.sleep_hours || 0);
  const study = Number(payload.study_hours || 0);
  const mood = Number(payload.mood_avg || 0);
  const retentionQuality = (Math.min(sleep, 8) / 8) * 0.4 + (Math.min(study, 8) / 8) * 0.4 + (Math.min(mood, 10) / 10) * 0.2;
  const risk = (1 - retentionQuality) * 100;
  return clamp(Math.round(risk), 0, 100);
}

function calculateHeuristicGpa(payload) {
  const attendance = Number(payload.attendance || 0) / 100;
  const assignment = Number(payload.assignment_completion || 0) / 100;
  const grade = Number(payload.current_grade || 0) / 100;
  const study = clamp(Number(payload.study_hours || 0), 0, 8) / 8;
  const socialPenalty = clamp(Number(payload.social_media_hours || 0), 0, 8) / 8;
  const sleep = clamp(Number(payload.sleep_hours || 0), 4, 9);
  const sleepScore = 1 - Math.min(Math.abs(7.5 - sleep) / 3.5, 1);
  const mood = clamp(Number(payload.mood_avg || 0), 1, 10) / 10;
  const exercise = clamp(Number(payload.exercise_days || 0), 0, 7) / 7;

  const weighted = (
    grade * 0.32 +
    attendance * 0.2 +
    assignment * 0.17 +
    study * 0.12 +
    sleepScore * 0.08 +
    mood * 0.06 +
    exercise * 0.04 -
    socialPenalty * 0.08
  );

  return clamp(Number((3.5 + weighted * 6.5).toFixed(2)), 3.5, 10);
}

function buildHeuristicPrediction(payload) {
  const burnout = calculateBurnoutRisk(payload);
  const distraction = calculateDistractionImpact(payload);
  const memoryRisk = calculateMemoryRetentionRisk(payload);
  const predictedGpa = calculateHeuristicGpa(payload);
  const gpaRisk = clamp((10 - predictedGpa) * 10, 0, 100);
  const aggregateRisk = Math.round(burnout * 0.32 + distraction * 0.22 + memoryRisk * 0.22 + gpaRisk * 0.24);
  const confidence = clamp(Math.round(84 - Math.abs(burnout - memoryRisk) * 0.1 - Math.abs(distraction - gpaRisk) * 0.08), 55, 90);

  return {
    predicted_gpa: predictedGpa,
    risk_level: riskLabelFromScore(aggregateRisk),
    burnout_risk: burnout,
    distraction_impact: distraction,
    memory_retention_risk: memoryRisk,
    confidence_score: confidence,
  };
}

function normalizePredictionResponse(raw, payload) {
  const baseline = buildHeuristicPrediction(payload);
  if (!raw || typeof raw !== 'object') return baseline;

  const rawGpa = Number(raw.predicted_gpa ?? raw.gpa ?? raw.prediction ?? baseline.predicted_gpa);
  const normalizedGpa = rawGpa > 10 ? rawGpa / 10 : rawGpa;

  const burnout = clamp(Math.round(Number(raw.burnout_risk ?? raw.burnout ?? baseline.burnout_risk)), 0, 100);
  const distraction = clamp(Math.round(Number(raw.distraction_impact ?? raw.distraction ?? baseline.distraction_impact)), 0, 100);
  const memoryRisk = clamp(Math.round(Number(raw.memory_retention_risk ?? raw.memory_risk ?? baseline.memory_retention_risk)), 0, 100);
  const confidence = clamp(Math.round(Number(raw.confidence_score ?? raw.confidence ?? baseline.confidence_score)), 0, 100);

  const aggregateRisk = Math.round(burnout * 0.35 + distraction * 0.25 + memoryRisk * 0.2 + clamp((10 - normalizedGpa) * 10, 0, 100) * 0.2);

  return {
    predicted_gpa: clamp(Number(normalizedGpa.toFixed(2)), 3.5, 10),
    risk_level: String(raw.risk_level || raw.risk || riskLabelFromScore(aggregateRisk)).toUpperCase(),
    burnout_risk: burnout,
    distraction_impact: distraction,
    memory_retention_risk: memoryRisk,
    confidence_score: confidence,
  };
}

function getAiServiceCandidates() {
  const configured = (process.env.AI_SERVICE_URL || '').trim();
  return [...new Set([configured, 'http://127.0.0.1:8000', 'http://localhost:8000'].filter(Boolean))];
}

async function postToAi(pathname, payload) {
  const urls = getAiServiceCandidates();
  let lastError = null;

  for (const baseUrl of urls) {
    try {
      const response = await axios.post(`${baseUrl}${pathname}`, payload, { timeout: 10000 });
      return response.data;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('AI service unavailable');
}

async function runSimulationModel(input) {
  return postToAi('/api/simulate', input);
}

function buildPredictionPayload(userId) {
  const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id=?').get(userId);
  const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id=?').all(userId);
  const today = new Date().toISOString().split('T')[0];
  const recentLogs = db.prepare("SELECT * FROM daily_logs WHERE user_id=? ORDER BY date DESC LIMIT 7").all(userId);
  const socialUsage = db.prepare("SELECT platform, SUM(minutes_used) as total FROM social_media_usage WHERE user_id=? AND date >= date('now','-7 days') GROUP BY platform").all(userId);
  const recentSessions = db.prepare("SELECT * FROM study_sessions WHERE user_id=? AND date(start_time) >= date('now','-7 days')").all(userId);

  const avgGrade = subjects.length ? subjects.reduce((a, s) => a + s.current_grade, 0) / subjects.length : 70;
  const avgAttendance = subjects.length ? subjects.reduce((a, s) => a + s.attendance_pct, 0) / subjects.length : 80;
  const avgAssignment = subjects.length ? subjects.reduce((a, s) => a + s.assignment_completion, 0) / subjects.length : 80;
  const totalSocialMins = socialUsage.reduce((a, s) => a + s.total, 0);
  const avgSocialHours = totalSocialMins / 60 / 7;
  const avgMood = recentLogs.length ? recentLogs.reduce((a, l) => a + l.mood_score, 0) / recentLogs.length : 6;
  const avgSleep = profile?.avg_sleep_hours || 7;
  const studyHours = recentSessions.reduce((acc, s) => {
    if (s.end_time) return acc + (new Date(s.end_time) - new Date(s.start_time)) / 3600000;
    return acc;
  }, 0) / Math.max(recentSessions.length, 1);

  return {
    attendance: avgAttendance,
    study_hours: studyHours || 3,
    assignment_completion: avgAssignment,
    social_media_hours: avgSocialHours,
    sleep_hours: avgSleep,
    mood_avg: avgMood,
    exercise_days: profile?.exercise_days || 3,
    current_grade: avgGrade
  };
}

// POST /api/predictions/generate
router.post('/generate', auth, async (req, res) => {
  const payload = buildPredictionPayload(req.user.id);
  try {
    const aiRawPrediction = await postToAi('/api/predict', payload);
    const prediction = normalizePredictionResponse(aiRawPrediction, payload);
    const result = db.prepare('INSERT INTO predictions (user_id, predicted_gpa, risk_level, burnout_risk, distraction_impact, memory_retention_risk, confidence_score) VALUES (?,?,?,?,?,?,?)').run(req.user.id, prediction.predicted_gpa, prediction.risk_level, prediction.burnout_risk, prediction.distraction_impact, prediction.memory_retention_risk, prediction.confidence_score);
    res.json({ success: true, prediction: { id: result.lastInsertRowid, ...prediction }, source: 'ai' });
  } catch (err) {
    // Heuristic fallback uses current user data instead of static defaults.
    const heuristic = buildHeuristicPrediction(payload);
    const result = db.prepare('INSERT INTO predictions (user_id, predicted_gpa, risk_level, burnout_risk, distraction_impact, memory_retention_risk, confidence_score) VALUES (?,?,?,?,?,?,?)').run(req.user.id, heuristic.predicted_gpa, heuristic.risk_level, heuristic.burnout_risk, heuristic.distraction_impact, heuristic.memory_retention_risk, heuristic.confidence_score);
    res.json({ success: true, prediction: { id: result.lastInsertRowid, ...heuristic }, source: 'heuristic', warning: 'AI service unavailable, used data-driven local estimate.' });
  }
});

// GET /api/predictions/latest
router.get('/latest', auth, (req, res) => {
  const prediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(req.user.id);
  res.json({ prediction });
});

// GET /api/predictions/simulation-plan
router.get('/simulation-plan', auth, (req, res) => {
  const saved = db.prepare('SELECT * FROM simulation_plans WHERE user_id = ?').get(req.user.id);
  if (saved) {
    const inputs = {};
    SIM_KEYS.forEach((k) => {
      inputs[k] = saved[k];
    });
    const simulation = {
      predicted_gpa: saved.predicted_gpa,
      risk_level: saved.risk_level,
      burnout_risk: saved.burnout_risk,
      confidence_score: saved.confidence_score,
    };
    return res.json({ inputs, simulation, updated_at: saved.updated_at, source: 'saved' });
  }

  const baseline = sanitizeSimulationInput(buildPredictionPayload(req.user.id));
  return res.json({ inputs: baseline, simulation: null, source: 'baseline' });
});

// GET /api/predictions/history
router.get('/history', auth, (req, res) => {
  const limit = parseInt(req.query.limit) || 30;
  const predictions = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at ASC LIMIT ?').all(req.user.id, limit);
  res.json({ predictions });
});

// POST /api/predictions/simulate
router.post('/simulate', auth, async (req, res) => {
  const input = sanitizeSimulationInput(req.body || {});
  try {
    const simulation = await runSimulationModel(input);
    res.json(simulation);
  } catch (err) {
    res.status(503).json({ error: 'Simulation service unavailable. Please try again in a moment.' });
  }
});

// POST /api/predictions/simulation-apply
router.post('/simulation-apply', auth, async (req, res) => {
  const input = sanitizeSimulationInput(req.body || {});
  try {
    const simulation = await runSimulationModel(input);

    db.prepare(`
      INSERT INTO simulation_plans (
        user_id, attendance, study_hours, assignment_completion, social_media_hours, sleep_hours, mood_avg, exercise_days,
        predicted_gpa, risk_level, burnout_risk, confidence_score, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,datetime('now','localtime'))
      ON CONFLICT(user_id) DO UPDATE SET
        attendance=excluded.attendance,
        study_hours=excluded.study_hours,
        assignment_completion=excluded.assignment_completion,
        social_media_hours=excluded.social_media_hours,
        sleep_hours=excluded.sleep_hours,
        mood_avg=excluded.mood_avg,
        exercise_days=excluded.exercise_days,
        predicted_gpa=excluded.predicted_gpa,
        risk_level=excluded.risk_level,
        burnout_risk=excluded.burnout_risk,
        confidence_score=excluded.confidence_score,
        updated_at=datetime('now','localtime')
    `).run(
      req.user.id,
      input.attendance,
      input.study_hours,
      input.assignment_completion,
      input.social_media_hours,
      input.sleep_hours,
      input.mood_avg,
      input.exercise_days,
      simulation.predicted_gpa,
      simulation.risk_level,
      simulation.burnout_risk,
      simulation.confidence_score
    );

    const user = db.prepare('SELECT name, email FROM users WHERE id = ?').get(req.user.id);
    if (user?.email) {
      await sendSimulationResult(user.email, user.name, input, simulation);
    }

    res.json({
      success: true,
      inputs: input,
      simulation,
      message:
        String(simulation.risk_level || '').toUpperCase() === 'HIGH' || String(simulation.risk_level || '').toUpperCase() === 'CRITICAL'
          ? 'Simulation applied. Risk is high, please improve routine factors.'
          : 'Simulation applied successfully. Your plan looks good.',
    });
  } catch (err) {
    res.status(503).json({ error: 'Unable to apply simulation right now. Please try again shortly.' });
  }
});

module.exports = router;
