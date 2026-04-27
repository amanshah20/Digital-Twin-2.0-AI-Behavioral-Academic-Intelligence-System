const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const otpEmailTemplate = (otp, purpose = 'verify') => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Digital Twin 2.0 — OTP Verification</title>
</head>
<body style="margin:0;padding:0;background-color:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(108,99,255,0.3);overflow:hidden;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#6C63FF,#00F5FF);padding:32px;text-align:center;">
            <div style="font-size:28px;font-weight:800;color:#fff;letter-spacing:-0.5px;">🧬 Digital Twin 2.0</div>
            <div style="font-size:14px;color:rgba(255,255,255,0.8);margin-top:6px;">Behavioral Academic Intelligence System</div>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px 48px;">
            <h2 style="color:#F0EEFF;font-size:22px;margin:0 0 12px 0;">
              ${purpose === 'verify' ? '✅ Verify Your Account' : '🔐 Reset Your Password'}
            </h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.6;margin:0 0 32px 0;">
              ${purpose === 'verify' 
                ? 'Welcome to Digital Twin 2.0! Use the code below to verify your email address and activate your account.'
                : 'You requested a password reset. Enter this code to proceed.'}
            </p>
            <!-- OTP Box -->
            <div style="background:#0A0A0F;border:2px solid #6C63FF;border-radius:12px;padding:28px;text-align:center;margin-bottom:32px;">
              <div style="font-size:13px;color:#8B88CC;letter-spacing:2px;text-transform:uppercase;margin-bottom:12px;">Your Verification Code</div>
              <div style="font-size:48px;font-weight:900;letter-spacing:12px;color:#6C63FF;font-family:'Courier New',monospace;text-shadow:0 0 20px rgba(108,99,255,0.5);">${otp}</div>
              <div style="margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.08);">
                <span style="background:rgba(255,77,148,0.15);color:#FF4D94;font-size:13px;padding:6px 14px;border-radius:20px;border:1px solid rgba(255,77,148,0.3);">⏱ Expires in 10 minutes</span>
              </div>
            </div>
            <p style="color:#8B88CC;font-size:14px;line-height:1.6;margin:0 0 24px 0;">
              Enter this code in the verification screen to continue. For security, this code can only be used once.
            </p>
            <div style="background:rgba(255,184,0,0.08);border:1px solid rgba(255,184,0,0.2);border-radius:8px;padding:16px;">
              <p style="color:#FFB800;font-size:13px;margin:0;"><strong>⚠️ Security Notice:</strong> Digital Twin 2.0 will never ask for your password via email. If you didn't request this code, please ignore this email — your account is safe.</p>
            </div>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:24px 48px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
            <p style="color:#444;font-size:12px;margin:0;">Digital Twin 2.0 · Behavioral Academic Intelligence System</p>
            <p style="color:#444;font-size:12px;margin:8px 0 0 0;">This is an automated message. Please do not reply.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const alertEmailTemplate = (studentName, alertType, metric, value, threshold) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(255,77,148,0.3);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#FF4D94,#6C63FF);padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:#fff;">🧬 Digital Twin 2.0 Alert</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="color:#F0EEFF;margin:0 0 16px 0;">Hi ${studentName} 👋</h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.6;margin:0 0 24px 0;">Your Digital Twin has detected an important change that needs your attention.</p>
            <div style="background:#0A0A0F;border-left:4px solid #FF4D94;border-radius:8px;padding:20px;margin-bottom:24px;">
              <div style="color:#FF4D94;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">${alertType}</div>
              <div style="color:#F0EEFF;font-size:18px;font-weight:600;">${metric}: <span style="color:#FF4D94;">${value}</span></div>
              <div style="color:#8B88CC;font-size:14px;margin-top:8px;">Threshold: ${threshold}</div>
            </div>
            <a href="${process.env.FRONTEND_URL}/dashboard" style="display:inline-block;background:linear-gradient(135deg,#6C63FF,#00F5FF);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:700;font-size:15px;">View Dashboard →</a>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
            <p style="color:#444;font-size:12px;margin:0;">Digital Twin 2.0 · To unsubscribe, update notification preferences in Settings</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const weeklyEmailTemplate = (studentName, data) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(108,99,255,0.3);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#6C63FF,#00F5FF);padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:#fff;">📊 Weekly Twin Report</div>
            <div style="color:rgba(255,255,255,0.8);font-size:13px;margin-top:4px;">${new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="color:#F0EEFF;margin:0 0 24px 0;">Weekly Summary for ${studentName}</h2>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td width="50%" style="padding-right:8px;">
                  <div style="background:#0A0A0F;border-radius:10px;padding:16px;text-align:center;border:1px solid rgba(108,99,255,0.2);">
                    <div style="color:#6C63FF;font-size:28px;font-weight:800;">${data.gpa || 'N/A'}</div>
                    <div style="color:#8B88CC;font-size:13px;margin-top:4px;">Predicted GPA</div>
                  </div>
                </td>
                <td width="50%" style="padding-left:8px;">
                  <div style="background:#0A0A0F;border-radius:10px;padding:16px;text-align:center;border:1px solid rgba(0,245,255,0.2);">
                    <div style="color:#00F5FF;font-size:28px;font-weight:800;">${data.focusScore || 0}%</div>
                    <div style="color:#8B88CC;font-size:13px;margin-top:4px;">Avg Focus Score</div>
                  </div>
                </td>
              </tr>
            </table>
            <div style="margin-top:24px;">
              <a href="${process.env.FRONTEND_URL}/reports" style="display:inline-block;background:linear-gradient(135deg,#6C63FF,#00F5FF);color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:700;font-size:15px;">View Full DNA Report →</a>
            </div>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const studyStartVerificationTemplate = (studentName, verifyUrl, expiresMinutes) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(108,99,255,0.3);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#6C63FF,#00F5FF);padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:#fff;">Study Monitoring Verification</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="color:#F0EEFF;margin:0 0 14px 0;">Hi ${studentName || 'Student'},</h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.6;margin:0 0 18px 0;">You clicked Start Studying on your dashboard. Confirm below to begin browser and window monitoring for this study session.</p>
            <div style="background:rgba(0,255,178,0.08);border:1px solid rgba(0,255,178,0.25);border-radius:10px;padding:14px;margin-bottom:20px;color:#00FFB2;font-size:13px;">
              You are starting to study now. Click verify to start secure tracking.
            </div>
            <a href="${verifyUrl}" style="display:inline-block;background:linear-gradient(135deg,#00FFB2,#00F5FF);color:#051018;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:800;font-size:15px;">Verify And Start Monitoring</a>
            <p style="color:#8B88CC;font-size:12px;line-height:1.6;margin:20px 0 0 0;">This verification link expires in ${expiresMinutes} minutes. If you did not request this, ignore this email.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const studySessionStartedTemplate = (studentName, subject) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(0,255,178,0.3);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#00FFB2,#00F5FF);padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:#051018;">Study Session Started</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="color:#F0EEFF;margin:0 0 14px 0;">Hi ${studentName || 'Student'},</h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.6;margin:0 0 18px 0;">Your study session has started successfully for <strong style="color:#F0EEFF;">${subject || 'General Study'}</strong>.</p>
            <div style="background:rgba(0,255,178,0.08);border:1px solid rgba(0,255,178,0.25);border-radius:10px;padding:14px;color:#00FFB2;font-size:13px;">
              Your session is started. Start your study now.
            </div>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const routineReminderTemplate = (studentName, activityName, scheduledTime) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(0,245,255,0.3);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#00F5FF,#6C63FF);padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:#fff;">Daily Routine Reminder</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 40px;">
            <h2 style="color:#F0EEFF;margin:0 0 14px 0;">Hi ${studentName || 'Student'},</h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.7;margin:0 0 16px 0;">
              It's now <strong style="color:#F0EEFF;">${scheduledTime}</strong>.
            </p>
            <div style="background:rgba(0,245,255,0.08);border:1px solid rgba(0,245,255,0.3);border-radius:10px;padding:16px;color:#00F5FF;font-size:15px;font-weight:700;">
              Time for: ${activityName}
            </div>
            <p style="color:#8B88CC;font-size:13px;line-height:1.6;margin:18px 0 0 0;">
              This reminder is based on your applied daily timetable in Digital Twin 2.0.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const simulationResultTemplate = (studentName, inputs, simulation) => {
  const risk = String(simulation?.risk_level || 'MEDIUM').toUpperCase();
  const isHighRisk = risk === 'HIGH' || risk === 'CRITICAL' || Number(simulation?.burnout_risk || 0) >= 70;
  const heading = isHighRisk ? 'Simulation Warning' : 'Simulation Looks Good';
  const summary = isHighRisk
    ? 'Your latest simulation indicates higher risk. Please improve your routine and reduce risk factors.'
    : 'Great job. Your latest simulation indicates a healthier routine and manageable risk.';

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="620" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid ${isHighRisk ? 'rgba(255,77,148,0.3)' : 'rgba(0,255,178,0.3)'};overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,${isHighRisk ? '#FF4D94,#FFB800' : '#00FFB2,#00F5FF'});padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:${isHighRisk ? '#fff' : '#051018'};">${heading}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 34px;">
            <h2 style="color:#F0EEFF;margin:0 0 12px 0;">Hi ${studentName || 'Student'},</h2>
            <p style="color:#8B88CC;font-size:14px;line-height:1.7;margin:0 0 18px 0;">${summary}</p>

            <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;margin-bottom:16px;">
              <div style="color:#8B88CC;font-size:12px;margin-bottom:8px;">Simulation Result</div>
              <div style="display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#F0EEFF;"><span>Predicted GPA</span><strong>${simulation?.predicted_gpa ?? '-'}/10</strong></div>
              <div style="display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#F0EEFF;margin-top:6px;"><span>Risk Level</span><strong style="color:${isHighRisk ? '#FF4D94' : '#00FFB2'};">${risk}</strong></div>
              <div style="display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#F0EEFF;margin-top:6px;"><span>Burnout Risk</span><strong>${simulation?.burnout_risk ?? '-'}%</strong></div>
              <div style="display:flex;justify-content:space-between;gap:10px;font-size:14px;color:#F0EEFF;margin-top:6px;"><span>Confidence</span><strong>${simulation?.confidence_score ?? '-'}%</strong></div>
            </div>

            <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;">
              <div style="color:#8B88CC;font-size:12px;margin-bottom:8px;">Your Applied Inputs</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;color:#F0EEFF;">
                <div>Attendance: <strong>${inputs?.attendance ?? '-'}%</strong></div>
                <div>Study Hours: <strong>${inputs?.study_hours ?? '-'}h/day</strong></div>
                <div>Assignment: <strong>${inputs?.assignment_completion ?? '-'}%</strong></div>
                <div>Social Media: <strong>${inputs?.social_media_hours ?? '-'}h/day</strong></div>
                <div>Sleep: <strong>${inputs?.sleep_hours ?? '-'}h/night</strong></div>
                <div>Mood: <strong>${inputs?.mood_avg ?? '-'}/10</strong></div>
                <div>Exercise: <strong>${inputs?.exercise_days ?? '-'} days/week</strong></div>
              </div>
            </div>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

const taskUpdateTemplate = (studentName, title, tone, body, task) => {
  const palette = {
    info: ['#00F5FF', '#6C63FF', '#F0EEFF'],
    warning: ['#FF4D94', '#FFB800', '#FFF3F8'],
    success: ['#00FFB2', '#00F5FF', '#051018'],
  };
  const [from, to, titleColor] = palette[tone] || palette.info;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0A0A0F;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0F;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#111118;border-radius:16px;border:1px solid rgba(108,99,255,0.25);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,${from},${to});padding:24px;text-align:center;">
            <div style="font-size:24px;font-weight:800;color:${titleColor};">${title}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:30px 36px;">
            <h2 style="color:#F0EEFF;margin:0 0 10px 0;">Hi ${studentName || 'Student'},</h2>
            <p style="color:#8B88CC;font-size:15px;line-height:1.7;margin:0 0 16px 0;">${body}</p>
            <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;">
              <div style="color:#8B88CC;font-size:12px;margin-bottom:6px;">Task Details</div>
              <div style="color:#F0EEFF;font-size:14px;line-height:1.7;">
                <div><strong>Heading:</strong> ${task.task_heading}</div>
                <div><strong>Task:</strong> ${task.task_name}</div>
                <div><strong>When:</strong> ${task.scheduled_date} at ${task.scheduled_time}</div>
              </div>
            </div>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

async function sendOTP(email, otp, purpose = 'verify') {
  const subject = purpose === 'verify' 
    ? 'Verify your Digital Twin 2.0 account' 
    : 'Reset your Digital Twin 2.0 password';
  
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject,
      html: otpEmailTemplate(otp, purpose),
    });
    return true;
  } catch (err) {
    console.error('Email send error:', err.message);
    return false;
  }
}

async function sendAlert(email, studentName, alertType, metric, value, threshold) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `⚠️ Digital Twin Alert: ${alertType}`,
      html: alertEmailTemplate(studentName, alertType, metric, value, threshold),
    });
    return true;
  } catch (err) {
    console.error('Alert email error:', err.message);
    return false;
  }
}

async function sendWeeklySummary(email, studentName, data) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `📊 Your Weekly Twin Report — ${new Date().toLocaleDateString()}`,
      html: weeklyEmailTemplate(studentName, data),
    });
    return true;
  } catch (err) {
    console.error('Weekly email error:', err.message);
    return false;
  }
}

async function sendStudyStartVerification(email, studentName, verifyUrl, expiresMinutes = 20) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify to start studying session monitoring',
      html: studyStartVerificationTemplate(studentName, verifyUrl, expiresMinutes),
    });
    return true;
  } catch (err) {
    console.error('Study verification email error:', err.message);
    return false;
  }
}

async function sendStudySessionStarted(email, studentName, subject = 'General Study') {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Your study session has started',
      html: studySessionStartedTemplate(studentName, subject),
    });
    return true;
  } catch (err) {
    console.error('Study session start email error:', err.message);
    return false;
  }
}

async function sendRoutineReminder(email, studentName, activityName, scheduledTime) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `⏰ Reminder: ${activityName}`,
      html: routineReminderTemplate(studentName, activityName, scheduledTime),
    });
    return true;
  } catch (err) {
    console.error('Routine reminder email error:', err.message);
    return false;
  }
}

async function sendSimulationResult(email, studentName, inputs, simulation) {
  try {
    const risk = String(simulation?.risk_level || 'MEDIUM').toUpperCase();
    const subjectPrefix = risk === 'HIGH' || risk === 'CRITICAL' ? '⚠️ High Risk Simulation' : '✅ Simulation Updated';
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${subjectPrefix} — Your What-If Result`,
      html: simulationResultTemplate(studentName, inputs, simulation),
    });
    return true;
  } catch (err) {
    console.error('Simulation result email error:', err.message);
    return false;
  }
}

async function sendTaskCreated(email, studentName, task) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Task added: ${task.task_name}`,
      html: taskUpdateTemplate(
        studentName,
        'Task Scheduled',
        'info',
        'Your task was successfully added to Memory Mesh. You will get a reminder at the scheduled time.',
        task,
      ),
    });
    return true;
  } catch (err) {
    console.error('Task created email error:', err.message);
    return false;
  }
}

async function sendTaskReminder(email, studentName, task) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `It's time: ${task.task_name}`,
      html: taskUpdateTemplate(
        studentName,
        'Task Reminder',
        'info',
        'It is time to complete your scheduled task. Open Memory Mesh and check out the task when done.',
        task,
      ),
    });
    return true;
  } catch (err) {
    console.error('Task reminder email error:', err.message);
    return false;
  }
}

async function sendTaskMissed(email, studentName, task) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Task missed: ${task.task_name}`,
      html: taskUpdateTemplate(
        studentName,
        'Task Not Completed',
        'warning',
        'Your task was not completed on the scheduled time, so it has been moved to pending tasks.',
        task,
      ),
    });
    return true;
  } catch (err) {
    console.error('Task missed email error:', err.message);
    return false;
  }
}

async function sendTaskCompleted(email, studentName, task) {
  try {
    await transporter.sendMail({
      from: `"Digital Twin 2.0" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `Work done: ${task.task_name}`,
      html: taskUpdateTemplate(
        studentName,
        'Work Done',
        'success',
        'Great work. You checked out this task as completed in Memory Mesh.',
        task,
      ),
    });
    return true;
  } catch (err) {
    console.error('Task completed email error:', err.message);
    return false;
  }
}

module.exports = {
  sendOTP,
  sendAlert,
  sendWeeklySummary,
  sendStudyStartVerification,
  sendStudySessionStarted,
  sendRoutineReminder,
  sendSimulationResult,
  sendTaskCreated,
  sendTaskReminder,
  sendTaskMissed,
  sendTaskCompleted,
};
