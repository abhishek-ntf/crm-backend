import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import routes from './routes/index.js';
import { LOCAL_CORS_ORIGINS, PRODUCTION, PRODUCTION_CORS_ORIGINS } from './config/production.js';
import { notFound, errorHandler } from './middleware/error.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
if (PRODUCTION) app.set('trust proxy', 1); // Render/Railway/Heroku sit behind a proxy

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const defaultCorsOrigins = PRODUCTION ? PRODUCTION_CORS_ORIGINS : LOCAL_CORS_ORIGINS;
const corsOrigins = [...new Set([
	...defaultCorsOrigins.split(','),
	...(process.env.CLIENT_URL || '').split(','),
].map((origin) => origin.trim()).filter(Boolean))];
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'Mini CRM API is running' }));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
