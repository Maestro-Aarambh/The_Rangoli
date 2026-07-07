import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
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

const defaultOrigins = ['http://localhost:5175'];
const corsOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())
  : defaultOrigins;

// credentials: true is required for the browser to send/receive the httpOnly
// accessToken cookie cross-origin (Frontend_Glass on :5175, this API on :3001).
// The frontend fetch/axios calls must set { credentials: 'include' } / { withCredentials: true }.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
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

app.use('/api', faucetRouter);
app.use('/api', showerRouter);
app.use('/api', basinRouter);
app.use('/api', sanitarywaredRouter);
app.use('/api', accessoryRouter);
app.use('/api', pipeRouter);
app.use('/api', searchRouter);
app.use('/api', enquiryRouter);
app.use('/api', orderRouter);
app.use('/api', authRouter);
app.use('/api', accountRouter);
app.use('/api', adminRouter);
app.use('/api', siteRouter);
app.use('/api', assistedRouter);
app.use('/api', catalogRouter);

app.use(handleUploadErrors);

app.use((err, req, res, next) => {  // eslint-disable-line no-unused-vars
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

export default app;
