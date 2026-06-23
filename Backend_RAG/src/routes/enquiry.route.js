/**
 * src/routes/enquiry.route.js
 *
 * POST /api/enquiry  — submit a quote request
 */

import { Router } from 'express';
import { submitEnquiry } from '../controllers/enquiry.controller.js';

const router = Router();

router.post('/enquiry', submitEnquiry);

export default router;