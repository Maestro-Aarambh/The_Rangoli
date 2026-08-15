import { Router } from 'express';
import * as ctrl from '../controllers/sanitaryware.controller.js';

const sanitarywaredRouter = Router();

sanitarywaredRouter.get('/sanitaryware/filters', ctrl.getSanitarywaredFilters);
sanitarywaredRouter.get('/sanitaryware',         ctrl.getAllSanitaryware);
sanitarywaredRouter.get('/sanitaryware/:id',     ctrl.getSanitarywaredById);

export default sanitarywaredRouter;