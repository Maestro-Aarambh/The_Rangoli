import Role from '../models/role.model.js';
import VerifiedUser from '../models/verified_user.model.js';
import { ROLE_ADMIN, ROLE_DEFINITIONS, ROLE_USER } from '../config/roles.js';
import { migrateUserOrderRefs } from './orderSync.util.js';
import { migrateCustomerUuids } from './customerUuid.util.js';

export async function ensureRolesSeeded() {
  for (const def of ROLE_DEFINITIONS) {
    await Role.updateOne(
      { _id: def._id },
      { $set: { name: def.name, slug: def.slug } },
      { upsert: true },
    );
  }
}

/** One-time style migration: map legacy isAdmin → role, default missing role to user. */
export async function migrateLegacyUserRoles() {
  const adminResult = await VerifiedUser.updateMany(
    {
      $or: [
        { isAdmin: true, role: { $ne: ROLE_ADMIN } },
        { isAdmin: true, role: { $exists: false } },
      ],
    },
    { $set: { role: ROLE_ADMIN } },
  );

  const userResult = await VerifiedUser.updateMany(
    { role: { $exists: false } },
    { $set: { role: ROLE_USER } },
  );

  if (adminResult.modifiedCount || userResult.modifiedCount) {
    console.log(
      `[roles] migrated users — admin: ${adminResult.modifiedCount}, defaulted: ${userResult.modifiedCount}`,
    );
  }
}

export async function initializeRoleSystem() {
  await ensureRolesSeeded();
  await migrateLegacyUserRoles();
  await migrateUserOrderRefs();
  await migrateCustomerUuids();
}
