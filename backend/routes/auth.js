const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db/database');
const { sendOTP } = require('../services/emailService');
const authMiddleware = require('../middleware/auth');

function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateTokens(userId) {
  const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
}

// POST /api/auth/send-otp
router.post('/send-otp', async (req, res) => {
  const { email, purpose = 'verify' } = req.body;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email address' });
  }

  if (purpose === 'verify') {
    const user = db.prepare('SELECT id, is_verified FROM users WHERE email = ?').get(email);
    if (!user) return res.status(404).json({ error: 'User not found. Please register first.' });
    if (user.is_verified) return res.status(400).json({ error: 'Email is already verified. Please login.' });
  }

  // Rate limit: max 3 per hour
  const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
  const recentOTPs = db.prepare("SELECT COUNT(*) as cnt FROM otp_store WHERE email = ? AND created_at > ? AND is_used = 0").get(email, oneHourAgo);
  if (recentOTPs.cnt >= 3) {
    return res.status(429).json({ error: 'Too many OTP requests. Please wait before requesting again.' });
  }

  const otp = generateOTP();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + parseInt(process.env.OTP_EXPIRY_MINUTES || 10) * 60000).toISOString();

  db.prepare("INSERT INTO otp_store (email, otp_hash, purpose, expires_at) VALUES (?,?,?,?)").run(email, otpHash, purpose, expiresAt);

  const sent = await sendOTP(email, otp, purpose);
  if (!sent) return res.status(502).json({ error: 'Failed to send OTP email. Please check email configuration and try again.' });

  res.json({ success: true, message: 'OTP sent to your email' });
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  const { email, otp, purpose = 'verify' } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'Email and OTP required' });

  const now = new Date().toISOString();
  const record = db.prepare("SELECT * FROM otp_store WHERE email = ? AND purpose = ? AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1").get(email, purpose, now);

  if (!record) return res.status(400).json({ error: 'OTP expired or not found. Please request a new one.' });

  // Check attempts
  if (record.attempts >= parseInt(process.env.OTP_MAX_ATTEMPTS || 5)) {
    return res.status(429).json({ error: 'Too many failed attempts. Please request a new OTP.' });
  }

  const isValid = await bcrypt.compare(otp, record.otp_hash);
  if (!isValid) {
    db.prepare("UPDATE otp_store SET attempts = attempts + 1 WHERE id = ?").run(record.id);
    return res.status(400).json({ error: 'Incorrect OTP code', attemptsLeft: parseInt(process.env.OTP_MAX_ATTEMPTS || 5) - record.attempts - 1 });
  }

  db.prepare("UPDATE otp_store SET is_used = 1 WHERE id = ?").run(record.id);

  if (purpose === 'verify') {
    db.prepare("UPDATE users SET is_verified = 1 WHERE email = ?").run(email);
  }

  res.json({ success: true, message: 'OTP verified successfully' });
});

// POST /api/auth/register (step 1 - basic account creation, before OTP)
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

  const existing = db.prepare("SELECT id, is_verified FROM users WHERE email = ?").get(email);
  if (existing && existing.is_verified) return res.status(409).json({ error: 'Email already registered' });

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing && !existing.is_verified) {
    db.prepare("UPDATE users SET name = ?, password_hash = ?, is_verified = 0, is_onboarded = 0 WHERE id = ?").run(name, passwordHash, existing.id);
    db.prepare("DELETE FROM otp_store WHERE email = ? AND is_used = 0").run(email);
    return res.json({ success: true, userId: existing.id, message: 'Account updated. Please verify your email.' });
  }

  const result = db.prepare("INSERT INTO users (name, email, password_hash) VALUES (?,?,?)").run(name, email, passwordHash);
  res.json({ success: true, userId: result.lastInsertRowid, message: 'Account created. Please verify your email.' });
});

// POST /api/auth/complete-registration
router.post('/complete-registration', async (req, res) => {
  const { email, profile, subjects, schedule, socialMedia, preferences } = req.body;

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!user.is_verified) return res.status(403).json({ error: 'Email not verified' });

  const userId = user.id;

  // Save student profile
  const p = profile || {};
  db.prepare(`INSERT OR REPLACE INTO student_profiles VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    userId, p.dateOfBirth || null, p.gender || null, p.phone || null,
    p.city || null, p.state || null, p.country || null, p.timezone || null,
    p.institution || null, p.degree || null, p.specialization || null,
    parseInt(p.semester) || 1, p.academicYear || null, p.studentId || null,
    parseInt(p.graduationYear) || null, p.studyMode || 'Mixed',
    p.preferredStudyTime || 'Evening', p.pomodoroEnabled ? 1 : 0,
    parseInt(p.pomodoroDuration) || 25, p.revisionFrequency || 'Weekly',
    p.studyEnvironment || 'Home', parseFloat(p.avgSleepHours) || 7,
    parseInt(p.exerciseDays) || 3, p.dietType || 'Regular',
    parseInt(p.stressBaseline) || 5, p.examAnxiety || 'Somewhat'
  );

  // Save subjects
  if (subjects && subjects.length > 0) {
    db.prepare('DELETE FROM academic_subjects WHERE user_id = ?').run(userId);
    const insertSubj = db.prepare('INSERT INTO academic_subjects (user_id, subject_name, credits, current_grade, attendance_pct, assignment_completion) VALUES (?,?,?,?,?,?)');
    subjects.forEach(s => insertSubj.run(userId, s.name, s.credits || 3, s.grade || 70, s.attendance || 80, s.assignments || 80));
  }

  // Save schedule
  if (schedule && schedule.length > 0) {
    db.prepare('DELETE FROM activity_schedule WHERE user_id = ?').run(userId);
    const insertSched = db.prepare('INSERT INTO activity_schedule (user_id, activity_type, activity_name, scheduled_time, duration_minutes) VALUES (?,?,?,?,?)');
    schedule.forEach(a => insertSched.run(userId, a.type, a.name, a.time, a.duration));
  }

  // Save social media
  if (socialMedia && socialMedia.length > 0) {
    db.prepare('DELETE FROM social_media_config WHERE user_id = ?').run(userId);
    const insertSocial = db.prepare('INSERT INTO social_media_config (user_id, platform, daily_limit_minutes) VALUES (?,?,?)');
    socialMedia.forEach(s => insertSocial.run(userId, s.platform, (s.hours || 1) * 60));
  }

  // Save notification preferences
  const np = preferences || {};
  db.prepare('INSERT OR REPLACE INTO notification_preferences VALUES (?,?,?,?,?,?,?,?)').run(
    userId, np.emailAlerts !== false ? 1 : 0, np.inAppAlerts !== false ? 1 : 0,
    parseFloat(np.socialLimitHours) || 3, parseFloat(np.attendanceThreshold) || 75,
    parseFloat(np.burnoutThreshold) || 70, parseInt(np.revisionOverdueDays) || 7,
    np.weeklySummary !== false ? 1 : 0
  );

  // Create trust score
  db.prepare('INSERT OR IGNORE INTO trust_scores (user_id, score, last_updated) VALUES (?,80,CURRENT_TIMESTAMP)').run(userId);

  // Mark as onboarded
  db.prepare('UPDATE users SET is_onboarded = 1 WHERE id = ?').run(userId);

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(userId);

  res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.json({ success: true, accessToken, user: { id: userId, name: user.name, email: user.email } });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  // Check lock
  if (user.account_locked_until && new Date(user.account_locked_until) > new Date()) {
    const remaining = Math.ceil((new Date(user.account_locked_until) - new Date()) / 60000);
    return res.status(423).json({ error: `Account locked. Try again in ${remaining} minutes.` });
  }

  if (!user.is_verified) {
    return res.status(403).json({ error: 'Email not verified', needsVerification: true });
  }

  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  db.prepare("UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?").run(user.id);

  const { accessToken, refreshToken } = generateTokens(user.id);

  res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.json({
    success: true,
    accessToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, isOnboarded: user.is_onboarded === 1 }
  });
});

// POST /api/auth/refresh-token
router.post('/refresh-token', (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) return res.status(401).json({ error: 'No refresh token' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const { accessToken, refreshToken } = generateTokens(decoded.userId);
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('refreshToken');
  res.json({ success: true });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (!user) return res.json({ success: true, message: 'If email exists, OTP was sent.' });

  const otp = generateOTP();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + 10 * 60000).toISOString();
  db.prepare("INSERT INTO otp_store (email, otp_hash, purpose, expires_at) VALUES (?,?,?,?)").run(email, otpHash, 'reset', expiresAt);
  const sent = await sendOTP(email, otp, 'reset');
  if (!sent) return res.status(502).json({ error: 'Failed to send OTP email. Please check email configuration and try again.' });

  res.json({ success: true, message: 'OTP sent' });
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword) return res.status(400).json({ error: 'All fields required' });

  const now = new Date().toISOString();
  const record = db.prepare("SELECT * FROM otp_store WHERE email = ? AND purpose = 'reset' AND is_used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1").get(email, now);
  if (!record) return res.status(400).json({ error: 'OTP expired or invalid' });

  const isValid = await bcrypt.compare(otp, record.otp_hash);
  if (!isValid) return res.status(400).json({ error: 'Incorrect OTP' });

  const hash = await bcrypt.hash(newPassword, 12);
  db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(hash, email);
  db.prepare("UPDATE otp_store SET is_used = 1 WHERE id = ?").run(record.id);

  res.json({ success: true, message: 'Password reset successfully' });
});

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, is_onboarded, avatar_url, created_at FROM users WHERE id = ?').get(req.user.id);
  res.json({ user });
});

module.exports = router;
