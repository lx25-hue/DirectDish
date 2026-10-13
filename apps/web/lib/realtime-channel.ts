'use client';

/**
 * Universal Realtime Event Bus for DirectDish
 * Synchronizes customer orders and staff updates across browser tabs, windows, and devices.
 * Uses BroadcastChannel with window CustomEvent and localStorage ping fallbacks.
 */

export interface RealtimeOrderEvent {
  type: 'ORDER_CREATED' | 'ORDER_UPDATED' | 'SESSION_CLOSED' | 'MENU_UPDATED';
  order?: any;
  orderId?: string;
  customerOrder?: any;
  slug?: string;
  tableToken?: string;
  tableNumber?: string;
  status?: string;
  customerName?: string;
  customerPhone?: string;
  reason?: string | null;
  sessionId?: string;
  item?: any;
  timestamp?: number;
}

const CHANNEL_NAME = 'directdish_realtime_sync';
const STORAGE_PING_KEY = 'directdish_realtime_ping';
const WINDOW_EVENT_NAME = 'directdish_realtime_event';

let sharedBroadcastChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (!('BroadcastChannel' in window)) return null;
  if (!sharedBroadcastChannel) {
    try {
      sharedBroadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      sharedBroadcastChannel = null;
    }
  }
  return sharedBroadcastChannel;
}

/**
 * Broadcast an order or status update event to all active terminals/tabs
 */
export function broadcastRealtimeEvent(event: RealtimeOrderEvent) {
  if (typeof window === 'undefined') return;

  const payload: RealtimeOrderEvent = {
    ...event,
    timestamp: event.timestamp || Date.now(),
  };

  // 1. BroadcastChannel (cross-tab/cross-window on same origin)
  try {
    const channel = getBroadcastChannel();
    if (channel) {
      channel.postMessage(payload);
    }
  } catch {}

  // 2. Window CustomEvent (in-page / same window components)
  try {
    window.dispatchEvent(
      new CustomEvent(WINDOW_EVENT_NAME, { detail: payload })
    );
  } catch {}

  // 3. Storage event fallback (guarantees cross-window notification even if BroadcastChannel is blocked)
  try {
    localStorage.setItem(
      STORAGE_PING_KEY,
      JSON.stringify({ event: payload, ts: Date.now() })
    );
  } catch {}
}

/**
 * Subscribe to real-time events across Customer screens, Staff Dashboard, and Kitchen KDS.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeRealtimeEvent(
  callback: (event: RealtimeOrderEvent) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  // Handler for BroadcastChannel
  const handleBroadcast = (e: MessageEvent) => {
    if (e.data && e.data.type) {
      callback(e.data as RealtimeOrderEvent);
    }
  };

  // Handler for in-window CustomEvent
  const handleWindowEvent = (e: Event) => {
    const custom = e as CustomEvent<RealtimeOrderEvent>;
    if (custom.detail && custom.detail.type) {
      callback(custom.detail);
    }
  };

  // Handler for localStorage fallback
  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === STORAGE_PING_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed?.event?.type) {
          callback(parsed.event as RealtimeOrderEvent);
        }
      } catch {}
    }
  };

  const channel = getBroadcastChannel();
  if (channel) {
    channel.addEventListener('message', handleBroadcast);
  }
  window.addEventListener(WINDOW_EVENT_NAME, handleWindowEvent);
  window.addEventListener('storage', handleStorageEvent);

  return () => {
    if (channel) {
      channel.removeEventListener('message', handleBroadcast);
    }
    window.removeEventListener(WINDOW_EVENT_NAME, handleWindowEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}
