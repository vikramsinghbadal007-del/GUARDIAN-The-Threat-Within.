import mongoose from 'mongoose';

const userSettingsSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    emergencyPreferences: {
      primaryContactId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrustedContact', default: null },
      secondaryContactId: { type: mongoose.Schema.Types.ObjectId, ref: 'TrustedContact', default: null },
      sosActivationMethod: {
        type: String,
        enum: ['long_press', 'tap_sequence', 'both'],
        default: 'both',
      },
      tapSequenceCount: { type: Number, min: 3, max: 6, default: 3 },
      sosCountdownSeconds: { type: Number, min: 0, max: 15, default: 5 },
      emergencyMessage: {
        type: String,
        default: 'I need urgent help. Please check my shared GUARDIAN location and respond.',
        maxlength: 300,
      },
      escalationWaitMinutes: { type: Number, min: 1, max: 30, default: 2 },
      locationSharingDurationMinutes: { type: Number, min: 15, max: 480, default: 60 },
    },
    privacySettings: {
      locationSharingEnabled: { type: Boolean, default: true },
      locationRetentionDays: { type: Number, enum: [1, 7, 30, 90], default: 30 },
      shareMedicalInfoInEmergency: { type: Boolean, default: true },
    },
    notificationSettings: {
      emergencyAlerts: { type: Boolean, default: true },
      safetyTimerReminders: { type: Boolean, default: true },
      locationSharingAlerts: { type: Boolean, default: true },
      accountSecurityAlerts: { type: Boolean, default: true },
    },
    appearanceSettings: {
      theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
      language: { type: String, enum: ['en', 'hi'], default: 'en' },
    },
  },
  { timestamps: true }
);

export const UserSettings = mongoose.model('UserSettings', userSettingsSchema);
