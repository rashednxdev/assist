import 'dotenv/config';
import dns from 'node:dns';
import mongoose from 'mongoose';
import { seedForm21Data } from './form21-data.js';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI required');
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  dns.setDefaultResultOrder('ipv4first');
  await mongoose.connect(uri);
  await seedForm21Data();
  await mongoose.disconnect();
  console.log('Form 21 seed complete');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
