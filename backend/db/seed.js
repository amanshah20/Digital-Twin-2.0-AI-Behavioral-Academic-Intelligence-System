require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('./database');

async function seed() {
  console.log('🌱 Seeding demo data...');

  // Demo user
  const passwordHash = await bcrypt.hash('Demo@123', 12);
  
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get('arjun@demo.com');
  let userId;

  if (!existingUser) {
    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, is_verified, is_onboarded, role, last_login)
      VALUES (?, ?, ?, 1, 1, 'student', CURRENT_TIMESTAMP)
    `).run('Arjun Sharma', 'arjun@demo.com', passwordHash);
    userId = result.lastInsertRowid;
  } else {
    userId = existingUser.id;
  }

  // Student profile
  db.prepare(`INSERT OR REPLACE INTO student_profiles VALUES (
    ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
  )`).run(userId,'2002-05-15','Male','+91-9876543210','Bangalore','Karnataka','India',
    'Asia/Kolkata','IIT Bangalore','B.Tech','Computer Science',5,'2023-2024',
    'CSE2021045',2025,'Online','Evening',1,25,'Weekly','Home',7,4,'Regular',5,'Somewhat');

  // Academic subjects
  const subjects = [
    ['Data Structures', 4, 72, 82, 78, 68],
    ['Operating Systems', 3, 65, 76, 70, 62],
    ['Database Management', 4, 78, 88, 85, 75],
    ['Computer Networks', 3, 61, 71, 65, 58],
    ['Software Engineering', 3, 74, 90, 80, 71],
  ];
  db.prepare('DELETE FROM academic_subjects WHERE user_id = ?').run(userId);
  const insertSubject = db.prepare(`INSERT INTO academic_subjects (user_id, subject_name, credits, current_grade, attendance_pct, assignment_completion, last_exam_score) VALUES (?,?,?,?,?,?,?)`);
  subjects.forEach(s => insertSubject.run(userId, ...s));

  // Trust score
  db.prepare('INSERT OR REPLACE INTO trust_scores (user_id, score, last_updated, integrity_streak) VALUES (?,?,CURRENT_TIMESTAMP,?)').run(userId, 74, 12);

  // Social media config
  const platforms = [
    ['Instagram', 90], ['YouTube', 120], ['WhatsApp', 60], ['Netflix', 45], ['Twitter', 30]
  ];
  db.prepare('DELETE FROM social_media_config WHERE user_id = ?').run(userId);
  const insertSocial = db.prepare('INSERT INTO social_media_config (user_id, platform, daily_limit_minutes) VALUES (?,?,?)');
  platforms.forEach(p => insertSocial.run(userId, ...p));

  // Notification preferences
  db.prepare('INSERT OR REPLACE INTO notification_preferences VALUES (?,?,?,?,?,?,?,?)').run(userId,1,1,3,75,70,7,1);

  // Activity schedule
  const schedule = [
    ['sleep','Wake Up','06:30',0,0],
    ['meal','Breakfast','07:00',30,0],
    ['routine','Morning Routine','07:30',30,0],
    ['commute','Commute to College','08:00',45,0],
    ['class','College Classes','09:00',360,0],
    ['meal','Lunch','13:00',45,0],
    ['study','Study Session 1','14:00',120,0],
    ['exercise','Exercise','16:30',45,1],
    ['leisure','Social/Leisure Time','17:30',60,0],
    ['study','Study Session 2','19:00',150,0],
    ['meal','Dinner','21:30',30,0],
    ['leisure','Entertainment','22:00',60,0],
    ['routine','Wind Down','23:00',30,0],
    ['sleep','Sleep','23:30',420,0],
  ];
  db.prepare('DELETE FROM activity_schedule WHERE user_id = ?').run(userId);
  const insertSchedule = db.prepare('INSERT INTO activity_schedule (user_id, activity_type, activity_name, scheduled_time, duration_minutes, is_optional) VALUES (?,?,?,?,?,?)');
  schedule.forEach(s => insertSchedule.run(userId, ...s));

  // Generate 90 days of mood + session data
  const insertLog = db.prepare('INSERT OR IGNORE INTO daily_logs (user_id, date, mood_score, mood_label, energy_level, sleep_hours, sleep_quality) VALUES (?,?,?,?,?,?,?)');
  const insertSession = db.prepare('INSERT OR IGNORE INTO study_sessions (user_id, start_time, end_time, subject, focus_score, tab_switches, distractions_count, session_type, pomodoro_count) VALUES (?,?,?,?,?,?,?,?,?)');
  const insertUsage = db.prepare('INSERT OR IGNORE INTO social_media_usage (user_id, date, platform, minutes_used) VALUES (?,?,?,?)');
  const insertPrediction = db.prepare('INSERT INTO predictions (user_id, predicted_gpa, risk_level, burnout_risk, distraction_impact, memory_retention_risk, confidence_score) VALUES (?,?,?,?,?,?,?)');

  const moods = ['😄','😊','😐','😔','😩'];
  const moodLabels = ['great','good','neutral','low','very_low'];
  const subjectNames = ['Data Structures','Operating Systems','Database Management','Computer Networks','Software Engineering'];

  for (let i = 89; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    // Burnout peak at day 45, recovery by day 70
    let moodBase;
    if (i > 70) moodBase = 6 + Math.random() * 3; // improving trend
    else if (i > 44) moodBase = 3 + Math.random() * 3; // burnout period
    else moodBase = 5 + Math.random() * 4; // recovery

    const moodScore = Math.max(1, Math.min(10, Math.round(moodBase)));
    const moodIdx = moodScore > 8 ? 0 : moodScore > 6 ? 1 : moodScore > 4 ? 2 : moodScore > 2 ? 3 : 4;

    insertLog.run(userId, dateStr, moodScore, moodLabels[moodIdx], Math.round(moodBase * 0.9), 5 + Math.random() * 3, Math.round(3 + Math.random() * 2));

    // Study sessions
    if (Math.random() > 0.2) {
      const focusScore = Math.max(30, Math.min(100, Math.round(moodBase * 8 + Math.random() * 20 - 10)));
      const tabSwitches = Math.round(Math.random() * 8);
      const subj = subjectNames[Math.floor(Math.random() * subjectNames.length)];
      const startH = 14 + Math.floor(Math.random() * 6);
      insertSession.run(userId,
        `${dateStr}T${String(startH).padStart(2,'0')}:00:00`,
        `${dateStr}T${String(startH+2).padStart(2,'0')}:00:00`,
        subj, focusScore, tabSwitches, Math.round(tabSwitches * 0.6), 'pomodoro', Math.round(Math.random() * 4));
    }

    // Social media usage
    ['Instagram','YouTube','WhatsApp'].forEach(platform => {
      const mins = Math.round(20 + Math.random() * 100);
      insertUsage.run(userId, dateStr, platform, mins);
    });
  }

  // Predictions over time (GPA trend: declining then recovering)
  for (let i = 30; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i * 3);
    let gpa;
    if (i > 20) gpa = 7.2 - (30-i) * 0.05 + Math.random() * 0.2;
    else if (i > 10) gpa = 6.5 + Math.random() * 0.3;
    else gpa = 6.8 + (10-i) * 0.06 + Math.random() * 0.2;
    gpa = Math.max(5, Math.min(10, gpa));
    const burnout = i > 15 ? 40 + Math.random() * 40 : 20 + Math.random() * 30;
    insertPrediction.run(userId, Math.round(gpa * 100)/100,
      gpa < 6.5 ? 'HIGH' : gpa < 7.2 ? 'MEDIUM' : 'LOW',
      Math.round(burnout), Math.round(20 + Math.random() * 30), Math.round(20 + Math.random() * 40), Math.round(75 + Math.random() * 20));
  }

  // Revision topics
  const topics = [
    ['Data Structures','Binary Trees',7,'overdue',3,''],
    ['Data Structures','Graph Algorithms',3,'overdue',4,'Review DFS/BFS'],
    ['Operating Systems','Process Scheduling',1,'due_today',3,''],
    ['Database Management','SQL Joins',0,'up_to_date',2,''],
    ['Computer Networks','TCP/IP Stack',5,'overdue',5,'Complex topic'],
    ['Software Engineering','Design Patterns',2,'due_soon',3,''],
    ['Data Structures','Dynamic Programming',10,'overdue',5,'Hard topic'],
    ['Operating Systems','Memory Management',0,'up_to_date',4,''],
  ];
  db.prepare('DELETE FROM revision_tracker WHERE user_id = ?').run(userId);
  const insertRevision = db.prepare('INSERT INTO revision_tracker (user_id, subject, topic, last_revised, next_due, revision_count, status, difficulty_rating, notes) VALUES (?,?,?,?,?,?,?,?,?)');
  topics.forEach(([subj, topic, daysAgo, status, diff, notes]) => {
    const last = new Date(); last.setDate(last.getDate() - daysAgo);
    const next = new Date(); next.setDate(next.getDate() - daysAgo + 3);
    insertRevision.run(userId, subj, topic, last.toISOString().split('T')[0], next.toISOString().split('T')[0], Math.max(0, 3 - Math.floor(daysAgo/5)), status, diff, notes);
  });

  // Notifications
  const notifs = [
    ['ALERT','Your attendance in Computer Networks has dropped to 71%. Minimum required is 75%.'],
    ['WARNING','Burnout risk detected at 73%. Consider taking a break today.'],
    ['INFO','Weekly performance summary is ready. Your focus improved by 12% this week!'],
    ['SUCCESS','Achievement unlocked: Data Champion — 12 days of validated data! 🏆'],
    ['ANOMALY','Data inconsistency detected: Reported 22 hours of activities in one day.'],
    ['WARNING','Social media usage exceeded daily limit by 1.5 hours yesterday.'],
    ['INFO','3 revision topics are overdue. Visit Memory Mesh to catch up.'],
    ['SUCCESS','New personal best: Focus score of 94% in today\'s study session!'],
  ];
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);
  const insertNotif = db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)');
  notifs.forEach(([type, msg]) => insertNotif.run(userId, type, msg));

  // Achievements
  const badges = [
    ['twin_born','Twin Born'],
    ['data_champion','Data Champion'],
    ['focus_master','Focus Master'],
  ];
  db.prepare('DELETE FROM achievements WHERE user_id = ?').run(userId);
  const insertBadge = db.prepare('INSERT INTO achievements (user_id, badge_key, badge_name) VALUES (?,?,?)');
  badges.forEach(([key, name]) => insertBadge.run(userId, key, name));

  // Target profile
  db.prepare('INSERT OR REPLACE INTO target_profiles VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP)').run(userId, 85, 6, 2, 7.5, 8.0);

  // DNA report
  db.prepare('INSERT OR IGNORE INTO dna_reports (user_id, report_date, productivity_score, focus_time_minutes, distraction_time_minutes, mood_avg, tab_switches, risk_trend, recommendations) VALUES (?,?,?,?,?,?,?,?,?)').run(
    userId, new Date().toISOString().split('T')[0], 72, 180, 45, 6.4, 14, 'improving',
    JSON.stringify(['Increase daily study hours to at least 4', 'Reduce Instagram usage', 'Review overdue revision topics'])
  );

  // Behavioral anomalies
  db.prepare('INSERT OR IGNORE INTO behavioral_anomalies (user_id, anomaly_type, severity, detected_at, details) VALUES (?,?,?,?,?)').run(
    userId, 'impossible_hours', 'major', new Date().toISOString(), 'Total daily activities exceeded 24 hours');
  db.prepare('INSERT OR IGNORE INTO behavioral_anomalies (user_id, anomaly_type, severity, detected_at, details) VALUES (?,?,?,?,?)').run(
    userId, 'mood_inconsistency', 'minor', new Date(Date.now()-86400000).toISOString(), 'Camera emotion (sad) differs from manual mood (9/10)');

  console.log('✅ Seed complete! Demo login: arjun@demo.com / Demo@123');
}

seed().catch(console.error);
