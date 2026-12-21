import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { production } from './config/production.js';

const secret = process.env.JWT_SECRET || '';
if (secret.length < 32 || secret.startsWith('change_this')) {
  const msg = 'JWT_SECRET must be a random string of at least 32 characters (see .env.example).';
  if (production) { console.error(msg); process.exit(1); }
  console.warn(`WARNING: ${msg}`);
}

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(PORT, () => console.log(`API running on port ${PORT}`)))
  .catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
