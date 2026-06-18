import { Router } from 'express';
import { searchProducts } from '../controllers/search.controller.js';
import { searchRateLimit } from '../middleware/searchRateLimit.js';

const searchRouter = Router();

searchRouter.get('/search', searchRateLimit, searchProducts);

export default searchRouter;