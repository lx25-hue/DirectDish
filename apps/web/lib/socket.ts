import { io, Socket } from 'socket.io-client';

const SOCKET_BASE_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000';

let socketInstance: Socket | null = null;

export interface SocketOrderPayload {
  id: string;
  orderNo: number;
  status: 'NEW' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'REJECTED' | 'CANCELLED';
  items: Array<{
    name: string;
    price: number;
    quantity: number;
    notes?: string | null;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  customerNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Initializes or returns active socket connection for the public customer namespace
 */
export function getCustomerSocket(
  sessionId?: string,
  tableToken?: string,
  slug?: string
): Socket {
  if (!socketInstance || !socketInstance.connected) {
    socketInstance = io(`${SOCKET_BASE_URL}/customer`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: {
        sessionId,
        tableToken,
        slug,
      },
    });

    socketInstance.on('connect', () => {
      if (sessionId && tableToken) {
        socketInstance?.emit('join-session', { sessionId, tableToken, slug });
      }
    });
  } else if (sessionId && tableToken) {
    socketInstance.emit('join-session', { sessionId, tableToken, slug });
  }

  return socketInstance;
}

/**
 * Cleanly disconnects the socket
 */
export function disconnectCustomerSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
