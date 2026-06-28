/**
 * Admin SSE stream — realtime order notifications.
 * GET /api/admin/events/stream
 */

import { attachAdminSseClient } from '../util/sse.util.js';

export function streamAdminEvents(req, res) {
  attachAdminSseClient(req, res);
}
