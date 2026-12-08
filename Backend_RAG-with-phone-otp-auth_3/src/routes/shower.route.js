import { Router } from 'express';
import * as showerController from '../controllers/shower.controller.js';

const showerRouter = Router();

showerRouter.get('/showers/filters', showerController.getShowerFilters);
showerRouter.get('/showers',         showerController.getAllShowers);
showerRouter.get('/showers/:id',     showerController.getShowerById);

export default showerRouter;