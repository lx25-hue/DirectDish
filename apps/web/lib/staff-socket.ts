import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from './api';

let socketInstance: Socket | null = null;
let currentToken: string | null = null;

export function getStaffSocket(token: string): Socket {
  if (socketInstance && currentToken === token && socketInstance.connected) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  currentToken = token;

  socketInstance = io(API_BASE_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  return socketInstance;
}

export function disconnectStaffSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    currentToken = null;
  }
}
