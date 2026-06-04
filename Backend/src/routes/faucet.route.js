import { Router } from 'express';
import * as faucetController from '../controllers/faucet.controller.js';
import { uploadMultiple } from '../util/upload.util.js';

const faucetRouter = Router();

// ─── Read routes (no upload middleware) ──────────────────────────────────────

faucetRouter.get('/faucets/filters', faucetController.getFaucetFilters);
faucetRouter.get('/faucets',         faucetController.getAllFaucets);
faucetRouter.get('/faucets/:id',     faucetController.getFaucetById);

export default faucetRouter;