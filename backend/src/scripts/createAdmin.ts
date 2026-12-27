import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Category } from '../models/Category.js';
import { MenuItem } from '../models/MenuItem.js';
import { User } from '../models/User.js';

function parseArgs(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const arg of process.argv.slice(2)) {
    const [k, v] = arg.replace(/^--/, '').split('=');
    if (k && v) result[k] = v;
  }
  return result;
}

async function run(): Promise<void> {
  const args = parseArgs();
  const email = args.email || process.env.ADMIN_EMAIL;
  const password = args.password || process.env.ADMIN_PASSWORD;
  const name = args.name || process.env.ADMIN_NAME || 'SmartDine Administrator';
  const role = (args.role as 'admin' | 'manager' | 'kitchen' | 'waiter') || 'admin';

  if (!email || !password) {
    console.error(
      'Usage: npm run create-admin -- --email=admin@example.com --password=StrongPassword123 --name="Admin" --role=admin'
    );
    console.error('Or set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Password must be at least 8 characters long.');
    process.exit(1);
  }

  await connectDatabase();
  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    existing.name = name;
    existing.role = role;
    existing.passwordHash = passwordHash;
    existing.isActive = true;
    await existing.save();
    console.info(`Updated staff account (${role}): ${existing.email}`);
  } else {
    const created = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      isActive: true,
    });
    console.info(`Created staff account (${role}): ${created.email} (id=${created._id})`);
  }

  // Ensure Categories and Menu exist? No, keep createAdmin strictly focused on user creation.
  void Category;
  void MenuItem;
  void crypto;
  await disconnectDatabase();
}

run().catch((err) => {
  console.error('Failed to create admin user:', err);
  process.exit(1);
});
