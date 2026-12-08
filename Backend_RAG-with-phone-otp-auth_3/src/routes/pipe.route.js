import { Router } from 'express';
import * as pipeController from '../controllers/pipe.controller.js';

const pipeRouter = Router();

pipeRouter.get('/pipes/filters', pipeController.getPipeFilters);
pipeRouter.get('/pipes',         pipeController.getAllPipes);
pipeRouter.get('/pipes/:id',     pipeController.getPipeById);

export default pipeRouter;
