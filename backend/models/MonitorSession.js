const { mongoose } = require('../db/mongo');

const monitorSessionSchema = new mongoose.Schema(
  {
    userId: { type: Number, required: true, index: true },
    subject: { type: String, default: 'General Study' },
    status: {
      type: String,
      enum: ['pending_verification', 'active', 'ended', 'expired'],
      default: 'pending_verification',
      index: true,
    },
    verificationTokenHash: { type: String, index: true },
    verificationExpiresAt: { type: Date, index: true },
    requestedAt: { type: Date, default: Date.now },
    verifiedAt: { type: Date },
    startedAt: { type: Date },
    endedAt: { type: Date },
    metrics: {
      tabSwitches: { type: Number, default: 0 },
      distractionsCount: { type: Number, default: 0 },
      browserEvents: { type: Number, default: 0 },
      windowEvents: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

monitorSessionSchema.index({ userId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.MonitorSession || mongoose.model('MonitorSession', monitorSessionSchema);
