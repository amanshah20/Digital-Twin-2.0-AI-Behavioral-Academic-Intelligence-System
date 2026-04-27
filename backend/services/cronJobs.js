const cron = require('node-cron');
const db = require('../db/database');
const {
  sendAlert,
  sendWeeklySummary,
  sendRoutineReminder,
  sendTaskReminder,
  sendTaskMissed,
} = require('./emailService');

function setupCronJobs(io) {
  // Every minute: send exact-time routine reminders based on applied schedule.
  cron.schedule('* * * * *', async () => {
    try {
      const now = db.prepare("SELECT strftime('%H:%M','now','localtime') as nowTime, date('now','localtime') as today").get();
      const users = db
        .prepare('SELECT u.id, u.name, u.email, np.email_alerts, np.inapp_alerts FROM users u LEFT JOIN notification_preferences np ON u.id = np.user_id WHERE u.is_onboarded = 1')
        .all();

      for (const user of users) {
        const activities = db
          .prepare('SELECT activity_name, scheduled_time FROM activity_schedule WHERE user_id = ? AND scheduled_time = ? ORDER BY id')
          .all(user.id, now.nowTime);

        for (const activity of activities) {
          const message = `Reminder: ${activity.activity_name} is scheduled now (${activity.scheduled_time}).`;
          const exists = db
            .prepare("SELECT id FROM notifications WHERE user_id = ? AND type = 'ROUTINE_REMINDER' AND message = ? AND date(created_at, 'localtime') = ? LIMIT 1")
            .get(user.id, message, now.today);

          if (exists) continue;

          if (user.inapp_alerts !== 0) {
            db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(user.id, 'ROUTINE_REMINDER', message);
            if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'ROUTINE_REMINDER', message });
          }

          if (user.email_alerts !== 0 && user.email) {
            await sendRoutineReminder(user.email, user.name, activity.activity_name, activity.scheduled_time);
          }
        }

        const pendingRoutineTasks = db.prepare(`
          SELECT s.activity_name, s.scheduled_time
          FROM activity_schedule s
          WHERE s.user_id = ?
            AND s.scheduled_time < ?
            AND NOT EXISTS (
              SELECT 1 FROM routine_task_logs r
              WHERE r.user_id = s.user_id
                AND r.task_name = s.activity_name
                AND r.log_date = ?
            )
          ORDER BY s.scheduled_time ASC
        `).all(user.id, now.nowTime, now.today);

        for (const task of pendingRoutineTasks) {
          const pendingMessage = `Missed task: ${task.activity_name} at ${task.scheduled_time}. This task is now pending.`;
          const alreadyNotified = db
            .prepare("SELECT id FROM notifications WHERE user_id = ? AND type = 'WARNING' AND message = ? AND date(created_at, 'localtime') = ? LIMIT 1")
            .get(user.id, pendingMessage, now.today);

          if (!alreadyNotified) {
            if (user.inapp_alerts !== 0) {
              db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(user.id, 'WARNING', pendingMessage);
              if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'WARNING', message: pendingMessage });
            }

            if (user.email_alerts !== 0 && user.email) {
              await sendRoutineReminder(user.email, user.name, `${task.activity_name} (Pending)`, task.scheduled_time);
            }
          }
        }

        const dueTasks = db.prepare(`
          SELECT id, heading as task_heading, activity_type as task_name, description, due_date as scheduled_date, due_time as scheduled_time
          FROM memory_tasks
          WHERE user_id = ?
            AND status != 'completed'
            AND due_date = ?
            AND due_time = ?
            AND reminder_sent_at IS NULL
          ORDER BY id ASC
        `).all(user.id, now.today, now.nowTime);

        for (const task of dueTasks) {
          const reminderMessage = `Reminder: your Memory Mesh task \"${task.task_name}\" is scheduled now (${task.scheduled_time}).`;

          if (user.inapp_alerts !== 0) {
            db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(user.id, 'INFO', reminderMessage);
            if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'INFO', message: reminderMessage });
          }

          if (user.email_alerts !== 0 && user.email) {
            await sendTaskReminder(user.email, user.name, task);
          }

          db.prepare("UPDATE memory_tasks SET reminder_sent_at = datetime('now','localtime'), updated_at = datetime('now','localtime') WHERE id = ?")
            .run(task.id);
        }

        const missedTasks = db.prepare(`
          SELECT id, heading as task_heading, activity_type as task_name, description, due_date as scheduled_date, due_time as scheduled_time
          FROM memory_tasks
          WHERE user_id = ?
            AND status != 'completed'
            AND status != 'pending'
            AND (due_date < ? OR (due_date = ? AND due_time < ?))
          ORDER BY due_date ASC, due_time ASC
        `).all(user.id, now.today, now.today, now.nowTime);

        for (const task of missedTasks) {
          const missedMessage = `Missed Memory Mesh task: ${task.task_name} at ${task.scheduled_time}. This task is now pending.`;

          db.prepare("UPDATE memory_tasks SET status='pending', pending_notified_at=datetime('now','localtime'), updated_at=datetime('now','localtime') WHERE id=?")
            .run(task.id);

          if (user.inapp_alerts !== 0) {
            db.prepare('INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)').run(user.id, 'WARNING', missedMessage);
            if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'WARNING', message: missedMessage });
          }

          if (user.email_alerts !== 0 && user.email) {
            await sendTaskMissed(user.email, user.name, task);
          }
        }
      }
    } catch (err) {
      console.error('Routine reminder cron error:', err.message);
    }
  });

  // Hourly: check thresholds and fire alerts
  cron.schedule('0 * * * *', async () => {
    try {
      const users = db.prepare('SELECT u.*, np.* FROM users u LEFT JOIN notification_preferences np ON u.id = np.user_id WHERE u.is_onboarded = 1').all();
      
      for (const user of users) {
        if (!user.email_alerts) continue;
        
        // Check attendance
        const subjects = db.prepare('SELECT * FROM academic_subjects WHERE user_id = ?').all(user.id);
        for (const s of subjects) {
          const threshold = user.attendance_threshold || 75;
          if (s.attendance_pct < threshold) {
            const existing = db.prepare("SELECT id FROM notifications WHERE user_id=? AND message LIKE ? AND created_at > datetime('now', '-1 day')").get(user.id, `%${s.subject_name}%attendance%`);
            if (!existing) {
              db.prepare("INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)").run(user.id, 'ALERT', `Your attendance in ${s.subject_name} is ${s.attendance_pct}% — below the ${threshold}% threshold.`);
              if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'ALERT', message: `Attendance warning: ${s.subject_name}` });
            }
          }
        }
        
        // Check latest prediction for burnout
        const prediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(user.id);
        if (prediction && prediction.burnout_risk > (user.burnout_threshold || 70)) {
          const existing = db.prepare("SELECT id FROM notifications WHERE user_id=? AND type='WARNING' AND message LIKE '%Burnout%' AND created_at > datetime('now', '-1 day')").get(user.id);
          if (!existing) {
            db.prepare("INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)").run(user.id, 'WARNING', `Burnout risk at ${prediction.burnout_risk}%. Take a break and prioritize sleep.`);
            if (io) io.to(`user_${user.id}`).emit('notification_new', { type: 'WARNING', message: 'Burnout risk detected' });
          }
        }
        
        // Check revision overdue
        const overdueCount = db.prepare("SELECT COUNT(*) as cnt FROM revision_tracker WHERE user_id=? AND next_due < date('now') AND status != 'up_to_date'").get(user.id);
        if (overdueCount.cnt >= (user.revision_overdue_days || 3)) {
          db.prepare("INSERT INTO notifications (user_id, type, message) VALUES (?,?,?)").run(user.id, 'INFO', `You have ${overdueCount.cnt} overdue revision topics. Visit Memory Mesh to catch up.`);
        }
      }
    } catch (err) {
      console.error('Cron hourly check error:', err.message);
    }
  });

  // Sunday 8AM: Weekly summary
  cron.schedule('0 8 * * 0', async () => {
    try {
      const users = db.prepare('SELECT u.*, np.weekly_summary FROM users u LEFT JOIN notification_preferences np ON u.id = np.user_id WHERE u.is_onboarded = 1').all();
      for (const user of users) {
        if (!user.weekly_summary) continue;
        const prediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(user.id);
        const sessions = db.prepare("SELECT AVG(focus_score) as avg_focus FROM study_sessions WHERE user_id=? AND start_time >= date('now','-7 days')").get(user.id);
        await sendWeeklySummary(user.email, user.name, { gpa: prediction?.predicted_gpa, focusScore: Math.round(sessions?.avg_focus || 0) });
      }
    } catch (err) {
      console.error('Weekly summary cron error:', err.message);
    }
  });

  // Midnight: auto-generate DNA reports
  cron.schedule('0 0 * * *', () => {
    try {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const users = db.prepare('SELECT id FROM users WHERE is_onboarded = 1').all();
      for (const user of users) {
        const existing = db.prepare("SELECT id FROM dna_reports WHERE user_id=? AND report_date=?").get(user.id, yesterday);
        if (!existing) {
          const prediction = db.prepare('SELECT * FROM predictions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').get(user.id);
          db.prepare("INSERT INTO dna_reports (user_id, report_date, productivity_score, focus_time_minutes, distraction_time_minutes, mood_avg, tab_switches, risk_trend, recommendations) VALUES (?,?,?,?,?,?,?,?,?)").run(user.id, yesterday, 65, 90, 30, 6, 5, prediction?.risk_level || 'MEDIUM', JSON.stringify(['Keep up the good work', 'Review revision topics regularly']));
        }
      }
    } catch (err) {
      console.error('Midnight cron error:', err.message);
    }
  });

  console.log('⏰ Cron jobs initialized');
}

module.exports = { setupCronJobs };
