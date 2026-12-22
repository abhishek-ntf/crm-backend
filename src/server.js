import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { LOCAL_PORT, PRODUCTION } from './config/production.js';

const secret = process.env.JWT_SECRET || '';
if (secret.length < 32 || secret.startsWith('change_this')) {
  const msg = 'JWT_SECRET must be a random string of at least 32 characters (see .env.example).';
  if (PRODUCTION) { console.error(msg); process.exit(1); }
  console.warn(`WARNING: ${msg}`);
}

const PORT = PRODUCTION ? process.env.PORT || LOCAL_PORT : LOCAL_PORT;

const startServer = async () => {
  try {
    await connectDB();
    console.log('Database connection ready');
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
};

startServer();
