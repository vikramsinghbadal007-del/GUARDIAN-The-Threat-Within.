import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { UserSettings } from '../models/UserSettings.js';
import { Responder } from '../models/Responder.js';
import { TrustedContact } from '../models/TrustedContact.js';

async function seed() {
  await connectDB();

  const passwordHash = await bcrypt.hash('Guardian@2026', 12);

  // 1. Seed Admin account
  let admin = await User.findOne({ email: 'admin@guardian.local' });
  if (!admin) {
    admin = await User.create({
      fullName: 'GUARDIAN System Administrator',
      email: 'admin@guardian.local',
      mobile: '+919000000001',
      passwordHash,
      role: 'admin',
      emailVerified: true,
    });
    await UserSettings.create({ userId: admin._id });
    console.log('[Seed] Created Admin: admin@guardian.local / Guardian@2026');
  }

  // 2. Seed Authorized Responder account
  let responderUser = await User.findOne({ email: 'responder@guardian.local' });
  if (!responderUser) {
    responderUser = await User.create({
      fullName: 'Meera Nair (Safety Responder)',
      email: 'responder@guardian.local',
      mobile: '+919000000002',
      passwordHash,
      role: 'responder',
      emailVerified: true,
    });
    await UserSettings.create({ userId: responderUser._id });
    await Responder.create({
      userId: responderUser._id,
      organization: 'GUARDIAN Rapid Response Unit',
      badgeNumber: 'GRD-RESP-104',
      serviceArea: 'Metro Central',
      availabilityStatus: 'available',
      isApproved: true,
      verifiedByAdminId: admin._id,
    });
    console.log('[Seed] Created Responder: responder@guardian.local / Guardian@2026');
  }

  // 3. Seed Sample Member Account with Verified Trusted Contacts
  let member = await User.findOne({ email: 'ananya@guardian.local' });
  if (!member) {
    member = await User.create({
      fullName: 'Ananya Sharma',
      email: 'ananya@guardian.local',
      mobile: '+919876543210',
      passwordHash,
      role: 'user',
      emailVerified: true,
      emergencyMedicalInfo: {
        bloodGroup: 'O+',
        allergies: 'None known',
        conditions: '',
        emergencyNotes: 'Prefer contact with primary guardian first.',
      },
    });
    await UserSettings.create({ userId: member._id });

    await TrustedContact.create([
      {
        userId: member._id,
        name: 'Kavita Sharma',
        mobile: '+919000000002',
        email: 'responder@guardian.local',
        relationship: 'Mother',
        priority: 1,
        notificationsEnabled: true,
        verificationStatus: 'verified',
        verifiedAt: new Date(),
        linkedUserId: responderUser._id,
      },
      {
        userId: member._id,
        name: 'Priya Menon',
        mobile: '+919811112233',
        email: 'priya@example.com',
        relationship: 'Friend',
        priority: 2,
        notificationsEnabled: true,
        verificationStatus: 'verified',
        verifiedAt: new Date(),
      },
    ]);
    console.log('[Seed] Created Member: ananya@guardian.local / Guardian@2026');
  }

  await disconnectDB();
  console.log('[Seed] Completed successfully.');
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
