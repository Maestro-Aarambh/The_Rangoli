/**
 * Server-Sent Events hub for admin-only realtime notifications.
 *
 * Usage:
 *   attachAdminSseClient(req, res) — on GET /api/admin/events/stream
 *   notifyNewOrderPlaced(order)    — after a quote/order is created
 */

const HEARTBEAT_MS = 25_000;

/** @type {Set<{ res: import('express').Response, heartbeat: NodeJS.Timeout }>} */
const adminClients = new Set();

function writeSseEvent(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function removeClient(client) {
  clearInterval(client.heartbeat);
  adminClients.delete(client);
}

function itemCount(items) {
  return (items || []).reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
}

function formatOrderRef(uuid) {
  if (!uuid) return '';
  const head = uuid.split('-')[0];
  return head ? head.toUpperCase() : '';
}

/**
 * Register an authenticated admin HTTP response as an SSE subscriber.
 * Call only after authenticate + requireAdmin middleware.
 */
export function attachAdminSseClient(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const client = {
    res,
    heartbeat: setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        removeClient(client);
      }
    }, HEARTBEAT_MS),
  };

  adminClients.add(client);
  writeSseEvent(res, 'connected', { ok: true, at: new Date().toISOString() });

  req.on('close', () => removeClient(client));
  req.on('error', () => removeClient(client));
}

/** Broadcast a typed event to all connected admin SSE clients. */
export function broadcastAdminEvent(event, data) {
  if (!adminClients.size) return;

  for (const client of [...adminClients]) {
    try {
      writeSseEvent(client.res, event, data);
    } catch (err) {
      console.error('[sse] Failed to write to admin client:', err.message);
      removeClient(client);
    }
  }
}

/** Notify admins that a new storefront order / quote was placed. */
export function notifyNewOrderPlaced(order) {
  const plain = order?.toObject ? order.toObject() : order;
  if (!plain) return;

  const uuid = plain.uuid || '';
  const payload = {
    type: 'order.placed',
    orderId: String(plain._id),
    uuid,
    ref: formatOrderRef(uuid),
    customerName: plain.customer?.name || '',
    customerPhone: plain.customer?.phone || '',
    total: plain.total ?? 0,
    itemCount: itemCount(plain.items),
    status: plain.status || 'pending',
    placedAt: plain.createdAt || new Date().toISOString(),
    placedBy: plain.placedBy?.name || null,
    placedByRole: plain.placedBy?.role || null,
  };

  broadcastAdminEvent('order.placed', payload);
}

export function getAdminSseClientCount() {
  return adminClients.size;
}
