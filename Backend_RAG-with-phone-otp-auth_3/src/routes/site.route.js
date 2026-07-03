import { Router } from 'express';
import { getPublicSiteTheme } from '../controllers/siteTheme.controller.js';

const router = Router();

router.get('/site/theme', getPublicSiteTheme);

export default router;
