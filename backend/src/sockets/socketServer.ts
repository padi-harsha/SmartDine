import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { isAllowedOrigin } from '../config/cors.js';
import { verifyAccessToken } from '../middleware/auth.js';
import { Order } from '../models/Order.js';
import { TableSession } from '../models/TableSession.js';

let ioInstance: SocketIOServer | null = null;

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    const authToken = socket.handshake.auth?.token as string | undefined;
    if (authToken) {
      try {
        const user = verifyAccessToken(authToken);
        socket.data.user = user;
        if (user.role === 'kitchen' || user.role === 'admin' || user.role === 'manager') {
          socket.join('kitchen');
        }
        if (user.role === 'waiter' || user.role === 'admin' || user.role === 'manager') {
          socket.join('waiter');
        }
        if (user.role === 'admin' || user.role === 'manager') {
          socket.join('admin');
        }
      } catch {
        // Invalid staff token; stay in unauthenticated guest scope
      }
    }

    socket.on(
      'order:join',
      async (
        payload: { orderId?: string; orderAccessToken?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          if (!payload?.orderId || !payload?.orderAccessToken) {
            ack?.({ ok: false, error: 'Missing order credentials' });
            return;
          }
          const order = await Order.findOne({
            _id: payload.orderId,
            orderAccessToken: payload.orderAccessToken,
          })
            .select('_id')
            .lean();

          if (!order) {
            ack?.({ ok: false, error: 'Unauthorized order subscription' });
            return;
          }

          await socket.join(`order:${order._id.toString()}`);
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, error: 'Failed to join order updates' });
        }
      }
    );

    socket.on(
      'table:join',
      async (
        payload: { sessionToken?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          if (!payload?.sessionToken) {
            ack?.({ ok: false, error: 'Missing table session token' });
            return;
          }
          const session = await TableSession.findOne({
            sessionToken: payload.sessionToken,
            status: { $ne: 'closed' },
          })
            .select('_id tableId')
            .lean();
          if (!session) {
            ack?.({ ok: false, error: 'Invalid or closed table session' });
            return;
          }
          await socket.join(`table:${session.tableId.toString()}`);
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, error: 'Failed to join table room' });
        }
      }
    );
  });

  ioInstance = io;
  return io;
}
