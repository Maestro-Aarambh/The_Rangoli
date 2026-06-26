import { Router } from 'express';
import { lookupProductBySku, searchProducts } from '../controllers/search.controller.js';
import { searchRateLimit } from '../middleware/searchRateLimit.js';
import { searchDebounce } from '../middleware/searchDebounce.js';

const searchRouter = Router();

searchRouter.get('/search', searchRateLimit, searchDebounce(searchProducts));
searchRouter.get('/products/lookup', lookupProductBySku);

export default searchRouter;