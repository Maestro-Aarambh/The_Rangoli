import { Router } from 'express';
import * as basinController from '../controllers/basin.controller.js';

const basinRouter = Router();

basinRouter.get('/basins/filters', basinController.getBasinFilters);
basinRouter.get('/basins',         basinController.getAllBasins);
basinRouter.get('/basins/:id',     basinController.getBasinById);

export default basinRouter;