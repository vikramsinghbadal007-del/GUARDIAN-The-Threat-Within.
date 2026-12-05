import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'responder', 'admin'], default: 'user', index: true },
    avatarUrl: { type: String, default: '' },
    dateOfBirth: { type: String, default: '' },
    address: { type: String, default: '', maxlength: 300 },
    emergencyMedicalInfo: {
      bloodGroup: { type: String, default: '' },
      allergies: { type: String, default: '' },
      conditions: { type: String, default: '' },
      emergencyNotes: { type: String, default: '' },
    },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    fcmTokens: [{ type: String }],
    lastKnownLocation: {
      lat: { type: Number },
      lng: { type: Number },
      accuracy: { type: Number },
      address: { type: String, default: '' },
      updatedAt: { type: Date },
    },
    locationSharing: {
      active: { type: Boolean, default: false },
      startedAt: { type: Date },
      expiresAt: { type: Date },
      shareToken: { type: String },
      incidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Emergency', default: null },
    },
    isActive: { type: Boolean, default: true },
    deletionRequestedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
