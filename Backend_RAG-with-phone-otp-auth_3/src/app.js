import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import faucetRouter       from './routes/faucet.route.js';
import showerRouter       from './routes/shower.route.js';
import basinRouter        from './routes/basin.route.js';
import sanitarywaredRouter from './routes/sanitaryware.route.js';
import accessoryRouter       from './routes/accessory.route.js';
import pipeRouter            from './routes/pipe.route.js';
import searchRouter       from './routes/search.route.js';
import enquiryRouter      from './routes/enquiry.route.js';
import orderRouter        from './routes/order.route.js';
import authRouter         from './routes/auth.route.js';
import accountRouter      from './routes/account.route.js';
import adminRouter        from './routes/admin.route.js';
import siteRouter         from './routes/site.route.js';
import assistedRouter     from './routes/assisted.route.js';
import catalogRouter      from './routes/catalog.route.js';
import { handleUploadErrors } from './util/upload.util.js';

const app = express();

// Trust one reverse-proxy hop (nginx) so express-rate-limit keys on the real client IP.
app.set('trust proxy', 1);

const defaultOrigins = ['http://localhost:5175'];
const corsOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())
  : defaultOrigins;

/**
 * Routes that return per-user / admin data. These must NEVER be cached by the
 * browser, nginx or a CDN — otherwise the admin UI reads stale data right
 * after a save (e.g. the visibility toggle snapping back).
 */
const PRIVATE_PREFIXES = ['/admin', '/orders', '/account', '/auth', '/assisted', '/enquiry'];

function isPrivatePath(path) {
  return PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Short CDN/browser cache for public catalog GETs only — never auth/admin/order routes. */
function publicCatalogCache(req, res, next) {
  if (req.method === 'GET' && !isPrivatePath(req.path)) {
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  }
  next();
}

/** Explicit no-store on private routes (belt and braces). */
function noStorePrivate(req, res, next) {
  if (isPrivatePath(req.path)) {
    res.set('Cache-Control', 'no-store');
  }
  next();
}

// credentials: true is required for the browser to send/receive the httpOnly
// accessToken cookie cross-origin (Frontend_Glass on :5175, this API on :3001).
// The frontend fetch/axios calls must set { credentials: 'include' } / { withCredentials: true }.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(compression());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());
// express-mongo-sanitize's default middleware reassigns req.query; Express 5
// exposes query as read-only — sanitize each object in place instead.
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.params) mongoSanitize.sanitize(req.params);
  if (req.query) mongoSanitize.sanitize(req.query);
  if (req.headers) mongoSanitize.sanitize(req.headers);
  next();
});

app.use('/api', noStorePrivate);
app.use('/api', publicCatalogCache, faucetRouter);
app.use('/api', publicCatalogCache, showerRouter);
app.use('/api', publicCatalogCache, basinRouter);
app.use('/api', publicCatalogCache, sanitarywaredRouter);
app.use('/api', publicCatalogCache, accessoryRouter);
app.use('/api', publicCatalogCache, pipeRouter);
app.use('/api', publicCatalogCache, searchRouter);
app.use('/api', publicCatalogCache, catalogRouter);
app.use('/api', publicCatalogCache, siteRouter);
app.use('/api', enquiryRouter);
app.use('/api', orderRouter);
app.use('/api', authRouter);
app.use('/api', accountRouter);
app.use('/api', adminRouter);
app.use('/api', assistedRouter);

app.use(handleUploadErrors);

app.use((err, req, res, next) => {  // eslint-disable-line no-unused-vars
  console.error(err.stack);
  const status = err.status || 500;
  const message = status < 500 ? (err.message || 'Request failed') : 'Internal Server Error';
  res.status(status).json({ message });
});

export default app;
