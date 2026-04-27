-- Digital Twin 2.0 — Complete Database Schema

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  is_verified INTEGER DEFAULT 0,
  is_onboarded INTEGER DEFAULT 0,
  role TEXT DEFAULT 'student',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login DATETIME,
  account_locked_until DATETIME
);

CREATE TABLE IF NOT EXISTS otp_store (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INTEGER DEFAULT 0,
  is_used INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id INTEGER PRIMARY KEY,
  date_of_birth DATE,
  gender TEXT,
  phone TEXT,
  city TEXT, state TEXT, country TEXT,
  timezone TEXT,
  institution TEXT,
  degree TEXT,
  specialization TEXT,
  semester INTEGER,
  academic_year TEXT,
  student_id TEXT,
  graduation_year INTEGER,
  study_mode TEXT,
  preferred_study_time TEXT,
  pomodoro_enabled INTEGER DEFAULT 0,
  pomodoro_duration INTEGER DEFAULT 25,
  revision_frequency TEXT,
  study_environment TEXT,
  avg_sleep_hours REAL,
  exercise_days INTEGER,
  diet_type TEXT,
  stress_baseline INTEGER,
  exam_anxiety TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS activity_schedule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  activity_type TEXT,
  activity_name TEXT,
  scheduled_time TEXT,
  duration_minutes INTEGER,
  is_optional INTEGER DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS academic_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  subject_name TEXT,
  credits INTEGER,
  current_grade REAL,
  attendance_pct REAL,
  assignment_completion REAL,
  last_exam_score REAL,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS social_media_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  platform TEXT,
  daily_limit_minutes INTEGER,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id INTEGER PRIMARY KEY,
  email_alerts INTEGER DEFAULT 1,
  inapp_alerts INTEGER DEFAULT 1,
  social_limit_hours REAL DEFAULT 3,
  attendance_threshold REAL DEFAULT 75,
  burnout_threshold REAL DEFAULT 70,
  revision_overdue_days INTEGER DEFAULT 7,
  weekly_summary INTEGER DEFAULT 1,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS daily_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  date DATE,
  mood_score INTEGER,
  mood_label TEXT,
  energy_level INTEGER,
  notes TEXT,
  camera_detected_emotion TEXT,
  voice_detected_tone TEXT,
  sleep_hours REAL,
  sleep_quality INTEGER,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  start_time DATETIME,
  end_time DATETIME,
  subject TEXT,
  focus_score INTEGER,
  tab_switches INTEGER DEFAULT 0,
  distractions_count INTEGER DEFAULT 0,
  session_type TEXT,
  pomodoro_count INTEGER DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS social_media_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  date DATE,
  platform TEXT,
  minutes_used INTEGER,
  detected_content_type TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  predicted_gpa REAL,
  risk_level TEXT,
  burnout_risk REAL,
  distraction_impact REAL,
  memory_retention_risk REAL,
  confidence_score REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS revision_tracker (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  subject TEXT,
  topic TEXT,
  last_revised DATE,
  next_due DATE,
  revision_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'not_started',
  difficulty_rating INTEGER DEFAULT 3,
  notes TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS memory_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  heading TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  description TEXT NOT NULL,
  due_date DATE,
  due_time TEXT NOT NULL,
  status TEXT DEFAULT 'scheduled',
  completed_at DATETIME,
  reminder_sent_at DATETIME,
  pending_notified_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  type TEXT,
  message TEXT,
  is_read INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS behavioral_anomalies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  anomaly_type TEXT,
  severity TEXT,
  detected_at DATETIME,
  details TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS tab_switch_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER,
  timestamp DATETIME,
  from_url TEXT,
  to_url TEXT,
  category TEXT
);

CREATE TABLE IF NOT EXISTS browser_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  session_id INTEGER,
  url TEXT,
  domain TEXT,
  category TEXT,
  duration_seconds INTEGER,
  is_study_related INTEGER,
  content_flag TEXT,
  timestamp DATETIME,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS trust_scores (
  user_id INTEGER PRIMARY KEY,
  score INTEGER DEFAULT 80,
  last_updated DATETIME,
  integrity_streak INTEGER DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS target_profiles (
  user_id INTEGER PRIMARY KEY,
  target_attendance REAL,
  target_study_hours REAL,
  target_social_hours REAL,
  target_sleep_hours REAL,
  target_gpa REAL,
  set_at DATETIME,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS dna_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  report_date DATE,
  productivity_score INTEGER,
  focus_time_minutes INTEGER,
  distraction_time_minutes INTEGER,
  mood_avg REAL,
  tab_switches INTEGER,
  risk_trend TEXT,
  recommendations TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  badge_key TEXT,
  badge_name TEXT,
  unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS routine_task_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  task_name TEXT NOT NULL,
  scheduled_time TEXT NOT NULL,
  completion_status TEXT NOT NULL,
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  log_date DATE NOT NULL DEFAULT (date('now', 'localtime')),
  FOREIGN KEY(user_id) REFERENCES users(id),
  UNIQUE(user_id, task_name, log_date)
);

CREATE TABLE IF NOT EXISTS simulation_plans (
  user_id INTEGER PRIMARY KEY,
  attendance REAL,
  study_hours REAL,
  assignment_completion REAL,
  social_media_hours REAL,
  sleep_hours REAL,
  mood_avg REAL,
  exercise_days REAL,
  predicted_gpa REAL,
  risk_level TEXT,
  burnout_risk REAL,
  confidence_score REAL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);
