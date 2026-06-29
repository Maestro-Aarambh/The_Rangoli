import { Router } from 'express';
import * as accessoryController from '../controllers/accessory.controller.js';

const accessoryRouter = Router();

accessoryRouter.get('/accessories/filters', accessoryController.getAccessoryFilters);
accessoryRouter.get('/accessories',         accessoryController.getAllAccessories);
accessoryRouter.get('/accessories/:id',     accessoryController.getAccessoryById);

export default accessoryRouter;
