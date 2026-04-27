const { mongoose } = require('../db/mongo');

const monitoringEventSchema = new mongoose.Schema(
  {
    userId: { type: Number, required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'MonitorSession', required: true, index: true },
    type: {
      type: String,
      enum: ['browser_activity', 'window_activity', 'tab_switch', 'visibility_change'],
      required: true,
      index: true,
    },
    timestamp: { type: Date, default: Date.now, index: true },
    payload: {
      url: String,
      domain: String,
      category: String,
      title: String,
      appName: String,
      windowTitle: String,
      durationSeconds: Number,
      isStudyRelated: Boolean,
      contentFlag: String,
      fromUrl: String,
      toUrl: String,
      state: String,
      source: String,
    },
  },
  { timestamps: true }
);

monitoringEventSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.models.MonitoringEvent || mongoose.model('MonitoringEvent', monitoringEventSchema);
