import 'dotenv/config';
import mongoose from 'mongoose';
import { connectToDatabase } from './config/database.js';
import Hub from './models/Hub.js';

const seedHubs = [
  { name: 'SwiftParcel Central Hub', city: 'Bengaluru', pincode: '560001', isOperational: true },
  { name: 'SwiftParcel North Hub', city: 'Delhi', pincode: '110001', isOperational: true },
  { name: 'SwiftParcel East Hub', city: 'Kolkata', pincode: '700001', isOperational: false },
];

try {
  await connectToDatabase();
  for (const hub of seedHubs) {
    await Hub.updateOne({ name: hub.name }, { $set: hub }, { upsert: true, runValidators: true });
  }
  console.log(`[SEED] Ensured ${seedHubs.length} hubs are present`);
} catch (error) {
  console.error(`[SEED] ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
