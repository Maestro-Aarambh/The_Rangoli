import { Router } from 'express';
import {
  getCatalogFilters,
  getCatalogProductBySlug,
  listCatalogCategories,
  listCatalogProductsBySlug,
} from '../controllers/catalog.controller.js';

const catalogRouter = Router();

catalogRouter.get('/catalog/categories', listCatalogCategories);
catalogRouter.get('/catalog/:slug/filters', getCatalogFilters);
catalogRouter.get('/catalog/:slug/:id', getCatalogProductBySlug);
catalogRouter.get('/catalog/:slug', listCatalogProductsBySlug);

export default catalogRouter;
