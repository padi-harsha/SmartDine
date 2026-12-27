import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Table } from '../models/Table.js';
import { runDevelopmentSeed } from './seedData.js';

async function main(): Promise<void> {
  console.info('[Seed] Connecting to database...');
  await connectDatabase();
  const result = await runDevelopmentSeed();
  const tables = await Table.find().sort({ tableNumber: 1 }).lean();

  console.info('[Seed] Completed development seed:', result);
  console.info('[Seed] Active table QR links (for local dev on http://localhost:5173):');
  for (const t of tables) {
    console.info(`  - ${t.label} (${t.zone}): http://localhost:5173/menu?table=${t.qrToken}`);
  }
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
