import crypto from 'crypto';
import mongoose from 'mongoose';
import Institute from '../models/Institute.js';
import User from '../models/User.js';
import { runUnscoped } from './context.js';

/**
 * Startup tasks, safe to run repeatedly:
 * 1. move data created before multi-tenancy into a first institute,
 * 2. replace old global unique indexes with per-institute ones,
 * 3. make sure a super admin account exists.
 */
export const bootstrapTenancy = () =>
  runUnscoped(async () => {
    const tenantModels = Object.values(mongoose.models).filter((m) => m.schema.path('institute'));
    const orphan = { institute: null };
    const legacyUsers = await User.collection.countDocuments({ ...orphan, role: { $ne: 'super_admin' } });

    if (legacyUsers > 0) {
      const home =
        (await Institute.findOne().sort({ createdAt: 1 })) ||
        (await Institute.create({
          name: 'MachadKaab Institute',
          code: 'MK',
          arabicName: 'معهد كاب للعلوم',
          address: 'Mogadishu, Somalia',
          email: 'registrar@machadkaab.edu',
        }));
      // Raw collection updates: nothing but the institute field is touched.
      for (const model of tenantModels) {
        const filter = model.modelName === 'User' ? { ...orphan, role: { $ne: 'super_admin' } } : orphan;
        await model.collection.updateMany(filter, { $set: { institute: home._id } });
      }
      console.log(`Multi-tenancy: moved existing records into "${home.name}".`);
    }

    for (const model of [Institute, ...tenantModels]) await model.syncIndexes();

    if (!(await User.exists({ role: 'super_admin' }))) {
      const email = (process.env.SUPER_ADMIN_EMAIL || 'superadmin@machadkaab.edu').toLowerCase();
      const password = process.env.SUPER_ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
      await User.create({ fullName: 'Super Admin', email, password, role: 'super_admin' });
      console.log(`Super admin created: ${email}`);
      if (!process.env.SUPER_ADMIN_PASSWORD) {
        console.log(`Temporary password (shown once, change it after login): ${password}`);
      }
    }
  });
