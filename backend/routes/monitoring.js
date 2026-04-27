const express = require('express');
const crypto = require('crypto');
const auth = require('../middleware/auth');
const db = require('../db/database');
const { mongoose } = require('../db/mongo');
const MonitorSession = require('../models/MonitorSession');
const MonitoringEvent = require('../models/MonitoringEvent');
const { sendStudySessionStarted, sendAlert } = require('../services/emailService');

const router = express.Router();

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const DISTRACTION_DOMAIN_KEYWORDS = [
  'youtube', 'youtu.be', 'instagram', 'facebook', 'twitter', 'x.com', 'poki', 'netflix', 'spotify', 'whatsapp', 'discord', 'tiktok', 'games', 'gaming', 'reels',
];

const DISTRACTION_APP_KEYWORDS = [
  'spotify', 'whatsapp', 'instagram', 'facebook', 'discord', 'telegram', 'steam', 'epic', 'game', 'valorant', 'chrome-games',
];

const ONE_PLACE_ALLOWED_URLS = [
  'https://chatgpt.com/',
  'https://www.youtube.com/',
  'https://www.google.com/',
];

const ONE_PLACE_ALLOWED_DOMAINS = ['youtube.com', 'chatgpt.com', 'google.com'];

const alertCooldown = new Map();
const tabSwitchNotifyCooldown = new Map();
const localMonitoringState = new Map();

function parseBool(value, defaultValue = true) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return ['true', '1', 'yes', 'y'].includes(value.toLowerCase());
  return defaultValue;
}

function extractDomain(url = '') {
  try {
    if (!url) return '';
    const candidate = url.startsWith('http') ? url : `https://${url}`;
    return new URL(candidate).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function hasKeyword(text = '', keywords = []) {
  const normalized = String(text || '').toLowerCase();
  return keywords.some((k) => normalized.includes(k));
}

function isAllowedOnePlaceDomain(domain = '') {
  const normalized = String(domain || '').toLowerCase();
  if (!normalized) return false;
  return ONE_PLACE_ALLOWED_DOMAINS.some((allowed) => normalized === allowed || normalized.endsWith(`.${allowed}`));
}

function normalizeUrl(input = '') {
  try {
    const parsed = new URL(String(input || '').trim());
    return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`.toLowerCase();
  } catch {
    return '';
  }
}

function isAllowedOnePlaceUrl(url = '') {
  const normalized = normalizeUrl(url);
  if (!normalized) return false;
  return ONE_PLACE_ALLOWED_URLS.some((allowed) => normalized.startsWith(allowed.toLowerCase()));
}

function isOnePlaceSource(source = '') {
  return String(source || '').toLowerCase() === 'one-place-browser';
}

function isMongoReady() {
  return mongoose?.connection?.readyState === 1;
}

function getLocalSession(userId) {
  return localMonitoringState.get(String(userId)) || null;
}

function setLocalSession(userId, session) {
  localMonitoringState.set(String(userId), session);
}

async function dispatchDistractionAlert(req, payload) {
  const { userId, targetType, targetName, reason } = payload;
  if (!targetName) return;

  const dedupeKey = `${userId}:${targetType}:${targetName.toLowerCase()}`;
  const now = Date.now();
  const previous = alertCooldown.get(dedupeKey) || 0;
  if (now - previous < 60 * 1000) return;
  alertCooldown.set(dedupeKey, now);

  const user = db.prepare('SELECT id, name, email FROM users WHERE id=?').get(userId);
  if (!user) return;

  const prefs = db.prepare('SELECT email_alerts, inapp_alerts FROM notification_preferences WHERE user_id=?').get(userId) || { email_alerts: 1, inapp_alerts: 1 };
  const message = `Study mode alert: ${targetType} distraction detected (${targetName}). Please close it and focus on studying.`;

  if (parseBool(prefs.inapp_alerts, true)) {
    const notif = db.prepare('INSERT INTO notifications (user_id, type, message, is_read) VALUES (?,?,?,0)').run(userId, 'ALERT', message);
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('monitoring_alert', {
        id: notif.lastInsertRowid,
        type: 'ALERT',
        message,
        created_at: new Date().toISOString(),
      });
    }
  }

  if (parseBool(prefs.email_alerts, true)) {
    sendAlert(
      user.email,
      user.name,
      'Distraction During Study',
      targetType === 'window' ? 'Window App' : 'Browser Tab',
      targetName,
      reason || 'Study mode active'
    ).catch(() => {});
  }
}

async function dispatchTabSwitchAlert(req, payload) {
  const { userId, fromUrl, toUrl, toDomain } = payload;
  const user = db.prepare('SELECT id, name, email FROM users WHERE id=?').get(userId);
  if (!user) return;

  const prefs = db.prepare('SELECT email_alerts, inapp_alerts FROM notification_preferences WHERE user_id=?').get(userId) || { email_alerts: 1, inapp_alerts: 1 };
  const safeFrom = fromUrl || 'unknown';
  const safeTo = toDomain || toUrl || 'hidden/external tab';

  const dedupeKey = `${userId}:tab-switch:${safeTo}`;
  const now = Date.now();
  const previous = tabSwitchNotifyCooldown.get(dedupeKey) || 0;
  if (now - previous < 10 * 1000) return;
  tabSwitchNotifyCooldown.set(dedupeKey, now);

  const message = `Tab switched: from ${safeFrom} to ${safeTo}`;

  if (parseBool(prefs.inapp_alerts, true)) {
    const notif = db.prepare('INSERT INTO notifications (user_id, type, message, is_read) VALUES (?,?,?,0)').run(userId, 'WARNING', message);
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${userId}`).emit('monitoring_alert', {
        id: notif.lastInsertRowid,
        type: 'WARNING',
        message,
        created_at: new Date().toISOString(),
      });
    }
  }

  if (parseBool(prefs.email_alerts, true)) {
    sendAlert(
      user.email,
      user.name,
      'Tab Switch Detected',
      'Switched To',
      safeTo,
      `From: ${safeFrom}`
    ).catch(() => {});
  }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function getLatestSession(userId) {
  return MonitorSession.findOne({ userId }).sort({ createdAt: -1 });
}

async function recalculateSessionMetrics(session) {
  if (!session) return;

  const counts = await MonitoringEvent.aggregate([
    { $match: { userId: session.userId, sessionId: session._id } },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 },
      },
    },
  ]);

  const distractionCount = await MonitoringEvent.countDocuments({
    userId: session.userId,
    sessionId: session._id,
    type: { $in: ['browser_activity', 'window_activity'] },
    'payload.isStudyRelated': false,
  });

  const map = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  session.metrics.tabSwitches = map.tab_switch || 0;
  session.metrics.browserEvents = map.browser_activity || 0;
  session.metrics.windowEvents = map.window_activity || 0;
  session.metrics.distractionsCount = distractionCount;
  await session.save();
}

router.delete('/history', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const session = getLocalSession(req.user.id);
    if (session) {
      session.metrics = { tabSwitches: 0, browserEvents: 0, windowEvents: 0, distractionsCount: 0 };
      setLocalSession(req.user.id, session);
    }
    return res.json({ success: true, deleted: 0, degradedMode: true });
  }

  const session = await getLatestSession(req.user.id);
  if (!session) return res.json({ success: true, deleted: 0 });

  const result = await MonitoringEvent.deleteMany({ userId: req.user.id, sessionId: session._id });
  session.metrics.tabSwitches = 0;
  session.metrics.browserEvents = 0;
  session.metrics.windowEvents = 0;
  session.metrics.distractionsCount = 0;
  await session.save();

  return res.json({ success: true, deleted: result.deletedCount || 0 });
}));

router.delete('/history/tab-switches', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const session = getLocalSession(req.user.id);
    if (session) {
      session.metrics.tabSwitches = 0;
      setLocalSession(req.user.id, session);
    }
    return res.json({ success: true, deleted: 0, degradedMode: true });
  }

  const session = await getLatestSession(req.user.id);
  if (!session) return res.json({ success: true, deleted: 0 });

  const result = await MonitoringEvent.deleteMany({
    userId: req.user.id,
    sessionId: session._id,
    type: 'tab_switch',
  });

  await recalculateSessionMetrics(session);
  return res.json({ success: true, deleted: result.deletedCount || 0 });
}));

router.delete('/history/windows', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const session = getLocalSession(req.user.id);
    if (session) {
      session.metrics.windowEvents = 0;
      setLocalSession(req.user.id, session);
    }
    return res.json({ success: true, deleted: 0, degradedMode: true });
  }

  const session = await getLatestSession(req.user.id);
  if (!session) return res.json({ success: true, deleted: 0 });

  const result = await MonitoringEvent.deleteMany({
    userId: req.user.id,
    sessionId: session._id,
    type: 'window_activity',
  });

  await recalculateSessionMetrics(session);
  return res.json({ success: true, deleted: result.deletedCount || 0 });
}));

router.post('/start-request', auth, asyncRoute(async (req, res) => {
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (!isMongoReady()) {
    const now = new Date();
    const subject = req.body?.subject || 'General Study';
    const localSessionId = `local-${req.user.id}-${Date.now()}`;

    setLocalSession(req.user.id, {
      userId: req.user.id,
      sessionId: localSessionId,
      status: 'active',
      subject,
      startedAt: now,
      requestedAt: now,
      endedAt: null,
      metrics: { tabSwitches: 0, browserEvents: 0, windowEvents: 0, distractionsCount: 0 },
    });

    await sendStudySessionStarted(user.email, user.name, subject).catch(() => {});

    return res.json({
      success: true,
      message: 'Monitoring started in local mode (MongoDB unavailable).',
      status: 'active',
      sessionId: localSessionId,
      startedAt: now,
      degradedMode: true,
    });
  }

  await MonitorSession.updateMany(
    { userId: req.user.id, status: { $in: ['pending_verification', 'active'] } },
    { $set: { status: 'ended', endedAt: new Date() } }
  );

  const now = new Date();
  const subject = req.body?.subject || 'General Study';

  const session = await MonitorSession.create({
    userId: req.user.id,
    subject,
    status: 'active',
    requestedAt: now,
    verifiedAt: now,
    startedAt: now,
  });

  await sendStudySessionStarted(user.email, user.name, subject);

  res.json({
    success: true,
    message: 'Monitoring started. Session start email has been sent.',
    status: session.status,
    sessionId: session._id,
    startedAt: session.startedAt,
  });
}));

router.get('/verify/:token', asyncRoute(async (req, res) => {
  const tokenHash = hashToken(req.params.token);
  const now = new Date();
  const session = await MonitorSession.findOne({
    verificationTokenHash: tokenHash,
    status: 'pending_verification',
    verificationExpiresAt: { $gt: now },
  });

  if (!session) {
    return res.status(400).send('<h2>Verification link is invalid or expired.</h2>');
  }

  session.status = 'active';
  session.verifiedAt = now;
  session.startedAt = now;
  session.verificationTokenHash = undefined;
  await session.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`user_${session.userId}`).emit('monitoring_status', {
      status: 'active',
      sessionId: String(session._id),
      startedAt: session.startedAt,
    });
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  return res.redirect(`${frontendUrl}/dashboard?monitoring=verified`);
}));

router.get('/status', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const localSession = getLocalSession(req.user.id);
    if (!localSession) return res.json({ status: 'inactive', degradedMode: true, metrics: { tabSwitches: 0, browserEvents: 0, windowEvents: 0, distractionsCount: 0 } });
    return res.json({
      status: localSession.status,
      sessionId: localSession.sessionId,
      startedAt: localSession.startedAt,
      requestedAt: localSession.requestedAt,
      endedAt: localSession.endedAt,
      metrics: localSession.metrics,
      degradedMode: true,
    });
  }

  const session = await getLatestSession(req.user.id);
  if (!session) return res.json({ status: 'inactive' });

  if (session.status === 'pending_verification' && session.verificationExpiresAt < new Date()) {
    session.status = 'expired';
    await session.save();
  }

  res.json({
    status: session.status,
    sessionId: String(session._id),
    startedAt: session.startedAt,
    requestedAt: session.requestedAt,
    metrics: session.metrics,
  });
}));

router.post('/stop', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const localSession = getLocalSession(req.user.id);
    if (!localSession) return res.json({ success: true, status: 'inactive', degradedMode: true });
    localSession.status = 'ended';
    localSession.endedAt = new Date();
    setLocalSession(req.user.id, localSession);
    return res.json({ success: true, status: 'ended', sessionId: localSession.sessionId, degradedMode: true });
  }

  const active = await MonitorSession.findOne({ userId: req.user.id, status: 'active' }).sort({ createdAt: -1 });
  if (!active) return res.json({ success: true, status: 'inactive' });

  active.status = 'ended';
  active.endedAt = new Date();
  await active.save();

  res.json({ success: true, status: 'ended', sessionId: String(active._id) });
}));

async function createEvent(req, type, payloadTransform) {
  const active = isMongoReady()
    ? await MonitorSession.findOne({ userId: req.user.id, status: 'active' }).sort({ createdAt: -1 })
    : getLocalSession(req.user.id);

  if (!active || active.status !== 'active') return null;

  const payload = payloadTransform(req.body || {});

  if (type === 'browser_activity') {
    const domainAllowed = isAllowedOnePlaceDomain(payload.domain || extractDomain(payload.url));
    const urlAllowed = isAllowedOnePlaceUrl(payload.url);
    if (domainAllowed || urlAllowed) {
      return { active, ignored: true, ignoreReason: 'allowed_browser_url' };
    }
  }

  if (type === 'tab_switch') {
    const toUrl = payload.toUrl || '';
    const toDomain = extractDomain(toUrl || payload.toDomain || '');
    const domainAllowed = isAllowedOnePlaceDomain(toDomain);
    const urlAllowed = isAllowedOnePlaceUrl(toUrl);
    const allowedFromButton = isOnePlaceSource(payload.source) && (domainAllowed || urlAllowed);
    if (allowedFromButton) {
      return { active, ignored: true, ignoreReason: 'allowed_tab_target' };
    }
  }

  if (!isMongoReady()) {
    if (!active.metrics) active.metrics = { tabSwitches: 0, browserEvents: 0, windowEvents: 0, distractionsCount: 0 };

    if (type === 'tab_switch') {
      const isAllowedOnePlaceSwitch = isOnePlaceSource(payload.source)
        && (isAllowedOnePlaceDomain(extractDomain(payload.toUrl)) || isAllowedOnePlaceUrl(payload.toUrl));
      if (!isAllowedOnePlaceSwitch) active.metrics.tabSwitches += 1;
    }
    if (type === 'browser_activity') {
      active.metrics.browserEvents += 1;
      if (payload.isStudyRelated === false) active.metrics.distractionsCount += 1;
    }
    if (type === 'window_activity') {
      active.metrics.windowEvents += 1;
      if (payload.isStudyRelated === false) active.metrics.distractionsCount += 1;
    }

    setLocalSession(req.user.id, active);
    return { active, event: { payload, timestamp: new Date(), _id: `local-${Date.now()}` } };
  }

  const event = await MonitoringEvent.create({
    userId: req.user.id,
    sessionId: active._id,
    type,
    timestamp: new Date(),
    payload,
  });

  if (type === 'tab_switch') {
    const isAllowedOnePlaceSwitch = isOnePlaceSource(payload.source)
      && (isAllowedOnePlaceDomain(extractDomain(payload.toUrl)) || isAllowedOnePlaceUrl(payload.toUrl));
    if (!isAllowedOnePlaceSwitch) active.metrics.tabSwitches += 1;
  }
  if (type === 'browser_activity') {
    active.metrics.browserEvents += 1;
    if (payload.isStudyRelated === false) active.metrics.distractionsCount += 1;
  }
  if (type === 'window_activity') {
    active.metrics.windowEvents += 1;
    if (payload.isStudyRelated === false) active.metrics.distractionsCount += 1;
  }

  await active.save();
  return { active, event };
}

router.post('/events/browser', auth, asyncRoute(async (req, res) => {
  const result = await createEvent(req, 'browser_activity', (body) => ({
    url: body.url,
    domain: (body.domain || extractDomain(body.url)).toLowerCase(),
    category: body.category,
    title: body.title,
    durationSeconds: parseInt(body.duration_seconds || body.durationSeconds || 0, 10),
    isStudyRelated: (() => {
      const source = body.source || 'web-client';
      const domain = (body.domain || extractDomain(body.url)).toLowerCase();
      if (isOnePlaceSource(source)) return isAllowedOnePlaceDomain(domain);
      return parseBool(body.is_study_related ?? body.isStudyRelated, true);
    })(),
    contentFlag: body.content_flag || body.contentFlag,
    source: body.source || 'web-client',
  }));

  if (!result) return res.status(409).json({ error: 'No active verified monitoring session' });
  if (result.ignored) return res.json({ success: true, ignoredForMetrics: true, reason: result.ignoreReason });

  const p = result.event.payload || {};
  const isAllowedOnePlaceSite = isOnePlaceSource(p.source) && isAllowedOnePlaceDomain(p.domain);
  const detectedDistraction = !isAllowedOnePlaceSite && (p.isStudyRelated === false || hasKeyword(`${p.domain} ${p.title}`, DISTRACTION_DOMAIN_KEYWORDS));
  if (detectedDistraction) {
    await dispatchDistractionAlert(req, {
      userId: req.user.id,
      targetType: 'browser',
      targetName: p.domain || p.url || 'unknown-tab',
      reason: p.title || 'Non-study website opened',
    });
  }

  return res.json({ success: true });
}));

router.post('/events/window', auth, asyncRoute(async (req, res) => {
  const result = await createEvent(req, 'window_activity', (body) => ({
    appName: body.appName || body.app_name || body.processName || 'UnknownApp',
    windowTitle: body.windowTitle || body.window_title || body.title || '',
    category: body.category,
    durationSeconds: parseInt(body.durationSeconds || body.duration_seconds || 0, 10),
    isStudyRelated: parseBool(body.isStudyRelated ?? body.is_study_related, true),
    source: body.source || 'desktop-agent',
  }));

  if (!result) return res.status(409).json({ error: 'No active verified monitoring session' });

  const p = result.event.payload || {};
  const detectedDistraction = p.isStudyRelated === false || hasKeyword(`${p.appName} ${p.windowTitle}`, DISTRACTION_APP_KEYWORDS);
  if (detectedDistraction) {
    await dispatchDistractionAlert(req, {
      userId: req.user.id,
      targetType: 'window',
      targetName: `${p.appName || 'unknown-app'}${p.windowTitle ? ` - ${p.windowTitle}` : ''}`,
      reason: 'Non-study app/window active',
    });
  }

  return res.json({ success: true });
}));

router.post('/events/tab-switch', auth, asyncRoute(async (req, res) => {
  const result = await createEvent(req, 'tab_switch', (body) => ({
    fromUrl: body.from_url || body.fromUrl,
    toUrl: body.to_url || body.toUrl,
    toDomain: extractDomain(body.to_url || body.toUrl || body.to_domain || body.toDomain),
    category: body.category,
    source: body.source || 'web-client',
  }));
  if (!result) return res.status(409).json({ error: 'No active verified monitoring session' });
  if (result.ignored) return res.json({ success: true, ignoredForMetrics: true, reason: result.ignoreReason });

  const p = result.event.payload || {};

  await dispatchTabSwitchAlert(req, {
    userId: req.user.id,
    fromUrl: p.fromUrl,
    toUrl: p.toUrl,
    toDomain: extractDomain(p.toUrl),
  });

  if (hasKeyword(`${p.toDomain} ${p.toUrl}`, DISTRACTION_DOMAIN_KEYWORDS)) {
    await dispatchDistractionAlert(req, {
      userId: req.user.id,
      targetType: 'browser',
      targetName: p.toDomain || p.toUrl || 'tab-switch',
      reason: 'Tab switched to non-study site',
    });
  }

  return res.json({ success: true });
}));

router.get('/realtime', auth, asyncRoute(async (req, res) => {
  if (!isMongoReady()) {
    const localSession = getLocalSession(req.user.id);
    if (!localSession) {
      return res.json({
        status: 'inactive',
        timeline: [],
        timelineSeries: [],
        recentEvents: [],
        topDomains: [],
        topWindows: [],
        domainActivity: [],
        windowActivity: [],
        tabSwitchDetails: [],
        history: [],
        metrics: { tabSwitches: 0, distractionsCount: 0, browserEvents: 0, windowEvents: 0 },
        degradedMode: true,
      });
    }

    return res.json({
      status: localSession.status,
      sessionId: localSession.sessionId,
      startedAt: localSession.startedAt,
      endedAt: localSession.endedAt,
      metrics: localSession.metrics,
      timeline: [],
      timelineSeries: [],
      topDomains: [],
      topWindows: [],
      domainActivity: [],
      windowActivity: [],
      tabSwitchDetails: [],
      history: [],
      degradedMode: true,
    });
  }

  const session = await MonitorSession.findOne({ userId: req.user.id, status: { $in: ['active', 'ended'] } }).sort({ createdAt: -1 });
  if (!session) {
    return res.json({
      status: 'inactive',
      timeline: [],
      recentEvents: [],
      topDomains: [],
      topWindows: [],
      metrics: { tabSwitches: 0, distractionsCount: 0, browserEvents: 0, windowEvents: 0 },
    });
  }

  const sinceMinutes = parseInt(req.query.minutes || '60', 10);
  const since = new Date(Date.now() - sinceMinutes * 60 * 1000);

  const timeline = await MonitoringEvent.aggregate([
    { $match: { userId: req.user.id, sessionId: session._id, timestamp: { $gte: since } } },
    {
      $group: {
        _id: {
          minute: { $dateToString: { format: '%H:%M', date: '$timestamp' } },
          type: '$type',
          isStudyRelated: '$payload.isStudyRelated',
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.minute': 1 } },
  ]);

  const timelineMap = new Map();
  for (const row of timeline) {
    const minute = row._id.minute;
    const entry = timelineMap.get(minute) || {
      minute,
      browserEvents: 0,
      windowEvents: 0,
      tabSwitches: 0,
      distractions: 0,
      total: 0,
    };
    if (row._id.type === 'browser_activity') entry.browserEvents += row.count;
    if (row._id.type === 'window_activity') entry.windowEvents += row.count;
    if (row._id.type === 'tab_switch') entry.tabSwitches += row.count;
    if (row._id.isStudyRelated === false) entry.distractions += row.count;
    entry.total += row.count;
    timelineMap.set(minute, entry);
  }
  const timelineSeries = Array.from(timelineMap.values()).sort((a, b) => a.minute.localeCompare(b.minute));

  const topDomains = await MonitoringEvent.aggregate([
    { $match: { userId: req.user.id, sessionId: session._id, type: 'browser_activity', timestamp: { $gte: since } } },
    { $group: { _id: '$payload.domain', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 300 },
  ]);

  const topWindows = await MonitoringEvent.aggregate([
    { $match: { userId: req.user.id, sessionId: session._id, type: 'window_activity', timestamp: { $gte: since } } },
    { $group: { _id: '$payload.appName', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 300 },
  ]);

  const domainActivityRaw = await MonitoringEvent.find({
    userId: req.user.id,
    sessionId: session._id,
    type: 'browser_activity',
    timestamp: { $gte: since },
  }).sort({ timestamp: -1 }).limit(300).lean();

  const windowActivityRaw = await MonitoringEvent.find({
    userId: req.user.id,
    sessionId: session._id,
    type: 'window_activity',
    timestamp: { $gte: since },
  }).sort({ timestamp: -1 }).limit(300).lean();

  const tabSwitchDetailsRaw = await MonitoringEvent.find({
    userId: req.user.id,
    sessionId: session._id,
    type: 'tab_switch',
    timestamp: { $gte: since },
  }).sort({ timestamp: -1 }).limit(300).lean();

  const recentEvents = await MonitoringEvent.find({ userId: req.user.id, sessionId: session._id })
    .sort({ timestamp: -1 })
    .limit(300)
    .lean();

  const domainActivity = domainActivityRaw.map((e) => ({
    id: String(e._id),
    time: e.timestamp,
    domain: e.payload?.domain || extractDomain(e.payload?.url),
    url: e.payload?.url,
    title: e.payload?.title,
    isStudyRelated: e.payload?.isStudyRelated !== false,
    durationSeconds: e.payload?.durationSeconds || 0,
  }));

  const windowActivity = windowActivityRaw.map((e) => ({
    id: String(e._id),
    time: e.timestamp,
    appName: e.payload?.appName || 'Unknown App',
    windowTitle: e.payload?.windowTitle || '',
    isStudyRelated: e.payload?.isStudyRelated !== false,
    durationSeconds: e.payload?.durationSeconds || 0,
  }));

  const tabSwitchDetails = tabSwitchDetailsRaw.map((e) => ({
    id: String(e._id),
    time: e.timestamp,
    fromUrl: e.payload?.fromUrl || '',
    toUrl: e.payload?.toUrl || '',
    toDomain: e.payload?.toDomain || extractDomain(e.payload?.toUrl),
  }));

  const history = recentEvents.map((e) => ({
    id: String(e._id),
    time: e.timestamp,
    type: e.type,
    source: e.payload?.source,
    isStudyRelated: e.payload?.isStudyRelated !== false,
    details: {
      url: e.payload?.url,
      domain: e.payload?.domain,
      title: e.payload?.title,
      appName: e.payload?.appName,
      windowTitle: e.payload?.windowTitle,
      fromUrl: e.payload?.fromUrl,
      toUrl: e.payload?.toUrl,
      toDomain: e.payload?.toDomain,
      durationSeconds: e.payload?.durationSeconds,
      category: e.payload?.category,
    },
  }));

  return res.json({
    status: session.status,
    sessionId: String(session._id),
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    metrics: session.metrics,
    timeline,
    timelineSeries,
    topDomains: topDomains.map((d) => ({ key: d._id || 'unknown', count: d.count })),
    topWindows: topWindows.map((w) => ({ key: w._id || 'unknown', count: w.count })),
    domainActivity,
    windowActivity,
    tabSwitchDetails,
    history,
  });
}));

module.exports = router;
