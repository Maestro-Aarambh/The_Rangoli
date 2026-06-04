import express from 'express';
import cors from 'cors';
import faucetRouter from './routes/faucet.route.js';
import { handleUploadErrors } from './util/upload.util.js';

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

app.use('/api', faucetRouter);

app.use(handleUploadErrors);  // catches multer errors → clean 400 response

app.use((err, req, res, next) => {  // eslint-disable-line no-unused-vars
  console.error(err.stack);
  res.status(500).json({ message: 'Server error', error: err.message });
});

export default app;