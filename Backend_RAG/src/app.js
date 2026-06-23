import express from 'express';
import cors from 'cors';
import faucetRouter       from './routes/faucet.route.js';
import showerRouter       from './routes/shower.route.js';
import basinRouter        from './routes/basin.route.js';
import sanitarywaredRouter from './routes/sanitaryware.route.js';
import searchRouter       from './routes/search.route.js';
import enquiryRouter      from './routes/enquiry.route.js';
import orderRouter        from './routes/order.route.js';
const app = express();

const defaultOrigins = ['http://localhost:5173', 'http://localhost:5175'];
const corsOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())
  : defaultOrigins;

app.use(cors({ origin: corsOrigins }));
app.use(express.json());

app.use('/api', faucetRouter);
app.use('/api', showerRouter);
app.use('/api', basinRouter);
app.use('/api', sanitarywaredRouter);
app.use('/api', searchRouter);
app.use('/api', enquiryRouter);
app.use('/api', orderRouter);

app.use((err, req, res, next) => {  // eslint-disable-line no-unused-vars
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

export default app;