require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const { connectMongo } = require('./db/mongo');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }
});
app.set('io', io);

// Ensure uploads dir exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rate limiting
const isProd = process.env.NODE_ENV === 'production';
const windowMinutes = Number(process.env.RATE_LIMIT_WINDOW_MINUTES || 15);
const windowMs = Math.max(1, windowMinutes) * 60 * 1000;
const generalMax = Number(process.env.RATE_LIMIT_MAX || (isProd ? 300 : 2000));
const loginMax = Number(process.env.AUTH_LOGIN_LIMIT_MAX || (isProd ? 20 : 100));
const otpMax = Number(process.env.AUTH_OTP_LIMIT_MAX || (isProd ? 10 : 30));

const generalLimit = rateLimit({
  windowMs,
  max: generalMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again shortly.' },
});

const loginLimit = rateLimit({
  windowMs,
  max: loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Too many login attempts. Please wait and try again.' },
});

const otpLimit = rateLimit({
  windowMs,
  max: otpMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please wait before requesting again.' },
});

app.use('/api', generalLimit);
app.use('/api/auth/login', loginLimit);
app.use('/api/auth/send-otp', otpLimit);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/predictions', require('./routes/predictions'));
app.use('/api/mood', require('./routes/mood'));
app.use('/api/monitoring', require('./routes/monitoring'));

const { analyticsRouter, notifRouter, socialRouter, revisionRouter, academicRouter, reportsRouter } = require('./routes/analytics');
app.use('/api/analytics', analyticsRouter);
app.use('/api/notifications', notifRouter);
app.use('/api/social', socialRouter);
app.use('/api/revision', revisionRouter);
app.use('/api/academic', academicRouter);
app.use('/api/reports', reportsRouter);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Socket.io
io.on('connection', (socket) => {
  socket.on('join_room', (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined room`);
  });

  socket.on('session_start', (data) => {
    socket.join(`session_${data.sessionId}`);
    io.to(`user_${data.userId}`).emit('study_session_update', { status: 'started', ...data });
  });

  socket.on('session_end', (data) => {
    io.to(`user_${data.userId}`).emit('study_session_update', { status: 'ended', ...data });
  });

  socket.on('mood_detected', (data) => {
    io.to(`user_${data.userId}`).emit('mood_update', data);
  });

  socket.on('tab_switched', (data) => {
    const alertLevel = data.count >= 5 ? 3 : data.count >= 3 ? 2 : 1;
    io.to(`user_${data.userId}`).emit('tab_switch', { ...data, alert_level: alertLevel });
  });

  socket.on('browser_activity', (data) => {
    if (!data.is_study_related) {
      io.to(`user_${data.userId}`).emit('session_alert', { level: 1, message: `Distraction detected: ${data.domain}`, domain: data.domain });
    }
  });

  socket.on('disconnect', () => {});
});

// Cron jobs
const { setupCronJobs } = require('./services/cronJobs');
setupCronJobs(io);

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  let mongoStatus = 'disabled';
  try {
    await connectMongo();
    mongoStatus = 'connected';
    console.log('🍃 MongoDB connected for monitoring store');
  } catch (err) {
    mongoStatus = `unavailable (${err.message})`;
    // Keep local development usable for auth/SQLite-backed features.
    if (process.env.NODE_ENV !== 'production') {
      console.warn('⚠️ MongoDB unavailable. Starting backend in degraded mode.');
      console.warn(`⚠️ Monitoring features may fail until MongoDB is reachable: ${err.message}`);
    } else {
      console.error('Failed to connect MongoDB:', err.message);
      process.exit(1);
    }
  }

  server.listen(PORT, () => {
    console.log(`🚀 Digital Twin 2.0 Backend running on http://localhost:${PORT}`);
    console.log(`📊 SQLite (legacy app data): ${process.env.DB_PATH}`);
    console.log(`🍃 MongoDB (monitoring): ${mongoStatus}`);
    console.log(`🤖 AI Service: ${process.env.AI_SERVICE_URL}`);
  });
}

startServer();
