export interface CartItem {
  menuItemId: string;
  name: string;
  price: number; // In integer paise
  qty: number;
  note?: string;
  isVeg?: boolean;
}

export interface CartState {
  items: CartItem[];
  orderNote: string;
  idempotencyKey: string;
  createdAt: number;
}

/**
 * Generates a collision-resistant unique idempotencyKey for a cart session.
 */
export function generateIdempotencyKey(): string {
  const rand = Math.random().toString(36).substring(2, 10);
  const time = Date.now().toString(36);
  return `cart_${time}_${rand}`;
}

export function getCartStorageKey(slug: string, token: string): string {
  return `directdish_cart_${slug}_${token}`;
}

/**
 * Loads persisted cart state from localStorage.
 */
export function loadCart(slug: string, token: string): CartState {
  if (typeof window === 'undefined') {
    return {
      items: [],
      orderNote: '',
      idempotencyKey: generateIdempotencyKey(),
      createdAt: Date.now(),
    };
  }

  try {
    const raw = localStorage.getItem(getCartStorageKey(slug, token)) || localStorage.getItem(`tablepay_cart_${slug}_${token}`);
    if (!raw) {
      return {
        items: [],
        orderNote: '',
        idempotencyKey: generateIdempotencyKey(),
        createdAt: Date.now(),
      };
    }

    const parsed: CartState = JSON.parse(raw);
    if (!parsed.idempotencyKey) {
      parsed.idempotencyKey = generateIdempotencyKey();
    }
    return parsed;
  } catch {
    return {
      items: [],
      orderNote: '',
      idempotencyKey: generateIdempotencyKey(),
      createdAt: Date.now(),
    };
  }
}

/**
 * Saves cart state to localStorage.
 */
export function saveCart(slug: string, token: string, state: CartState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getCartStorageKey(slug, token), JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist cart to localStorage', err);
  }
}

/**
 * Clears cart from localStorage and creates a fresh idempotencyKey.
 */
export function clearCart(slug: string, token: string): CartState {
  const freshState: CartState = {
    items: [],
    orderNote: '',
    idempotencyKey: generateIdempotencyKey(),
    createdAt: Date.now(),
  };
  saveCart(slug, token, freshState);
  return freshState;
}

/**
 * Computes price breakdown in paise.
 */
export function calculateCartTotals(items: CartItem[], taxPercent: number = 0) {
  const subtotalPaise = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const taxPaise = Math.round((subtotalPaise * (taxPercent || 0)) / 100);
  const totalPaise = subtotalPaise + taxPaise;

  return {
    subtotalPaise,
    taxPaise,
    totalPaise,
    subtotalRupees: (subtotalPaise / 100).toFixed(2),
    taxRupees: (taxPaise / 100).toFixed(2),
    totalRupees: (totalPaise / 100).toFixed(2),
    totalItemCount: items.reduce((sum, item) => sum + item.qty, 0),
  };
}

/**
 * Currency formatter for Indian Rupees (₹)
 */
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}
