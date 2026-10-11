import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface CartItem {
  id: string; // menuItemId
  name: string;
  price: number; // in integer paise (e.g. 15000 = ₹150)
  qty: number;
  note?: string;
  isVeg?: boolean;
  imageUrl?: string | null;
}

export interface RestaurantCart {
  items: CartItem[];
  orderNote: string;
  idempotencyKey: string;
  updatedAt: number;
}

interface CartStoreState {
  // Carts keyed strictly by restaurant slug so carts never mix across restaurants
  carts: Record<string, RestaurantCart>;

  // Actions
  addItem: (
    slug: string,
    item: {
      id: string;
      name: string;
      price: number;
      isVeg?: boolean;
      imageUrl?: string | null;
    },
    note?: string
  ) => void;
  updateQty: (slug: string, itemId: string, delta: number) => void;
  removeItem: (slug: string, itemId: string) => void;
  removeItemByName: (slug: string, name: string) => void;
  setItemNote: (slug: string, itemId: string, note: string) => void;
  setOrderNote: (slug: string, note: string) => void;
  clearCart: (slug: string) => void;
  getIdempotencyKey: (slug: string) => string;
}

export function generateIdempotencyKey(): string {
  return `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set, get) => ({
      carts: {},

      getIdempotencyKey: (slug) => {
        const state = get();
        const currentCart = state.carts[slug];
        if (currentCart?.idempotencyKey) {
          return currentCart.idempotencyKey;
        }
        const newKey = generateIdempotencyKey();
        set({
          carts: {
            ...state.carts,
            [slug]: {
              items: currentCart?.items || [],
              orderNote: currentCart?.orderNote || '',
              idempotencyKey: newKey,
              updatedAt: Date.now(),
            },
          },
        });
        return newKey;
      },

      addItem: (slug, item, note) => {
        set((state) => {
          const currentCart = state.carts[slug] || {
            items: [],
            orderNote: '',
            idempotencyKey: generateIdempotencyKey(),
            updatedAt: Date.now(),
          };

          const existingIndex = currentCart.items.findIndex((i) => i.id === item.id);
          let newItems: CartItem[];

          if (existingIndex >= 0) {
            newItems = currentCart.items.map((it, idx) => {
              if (idx === existingIndex) {
                return {
                  ...it,
                  qty: Math.min(it.qty + 1, 99),
                  note: note !== undefined ? note : it.note,
                };
              }
              return it;
            });
          } else {
            newItems = [
              ...currentCart.items,
              {
                id: item.id,
                name: item.name,
                price: item.price,
                qty: 1,
                isVeg: item.isVeg,
                imageUrl: item.imageUrl,
                note: note || undefined,
              },
            ];
          }

          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                items: newItems,
                idempotencyKey: currentCart.idempotencyKey || generateIdempotencyKey(),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      updateQty: (slug, itemId, delta) => {
        set((state) => {
          const currentCart = state.carts[slug];
          if (!currentCart) return state;

          const newItems = currentCart.items
            .map((it) => {
              if (it.id === itemId) {
                const newQty = it.qty + delta;
                return newQty > 0 ? { ...it, qty: Math.min(newQty, 99) } : null;
              }
              return it;
            })
            .filter((it): it is CartItem => it !== null);

          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                items: newItems,
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      removeItem: (slug, itemId) => {
        set((state) => {
          const currentCart = state.carts[slug];
          if (!currentCart) return state;

          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                items: currentCart.items.filter((it) => it.id !== itemId),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      removeItemByName: (slug, name) => {
        set((state) => {
          const currentCart = state.carts[slug];
          if (!currentCart) return state;

          const target = name.toLowerCase().trim();
          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                items: currentCart.items.filter(
                  (it) => !it.name.toLowerCase().includes(target) && it.id !== name
                ),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      setItemNote: (slug, itemId, note) => {
        set((state) => {
          const currentCart = state.carts[slug];
          if (!currentCart) return state;

          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                items: currentCart.items.map((it) =>
                  it.id === itemId ? { ...it, note: note.slice(0, 200) } : it
                ),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      setOrderNote: (slug, note) => {
        set((state) => {
          const currentCart = state.carts[slug] || {
            items: [],
            orderNote: '',
            idempotencyKey: generateIdempotencyKey(),
            updatedAt: Date.now(),
          };

          return {
            carts: {
              ...state.carts,
              [slug]: {
                ...currentCart,
                orderNote: note.slice(0, 300),
                updatedAt: Date.now(),
              },
            },
          };
        });
      },

      clearCart: (slug) => {
        set((state) => ({
          carts: {
            ...state.carts,
            [slug]: {
              items: [],
              orderNote: '',
              idempotencyKey: generateIdempotencyKey(),
              updatedAt: Date.now(),
            },
          },
        }));
      },
    }),
    {
      name: 'directdish_customer_carts',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/**
 * Convenient React hook to interact with a specific restaurant's cart
 */
export function useCart(slug: string) {
  const cartState = useCartStore((state) => state.carts[slug]);
  const addItem = useCartStore((state) => state.addItem);
  const updateQty = useCartStore((state) => state.updateQty);
  const removeItem = useCartStore((state) => state.removeItem);
  const removeItemByName = useCartStore((state) => state.removeItemByName);
  const setItemNote = useCartStore((state) => state.setItemNote);
  const setOrderNote = useCartStore((state) => state.setOrderNote);
  const clearCart = useCartStore((state) => state.clearCart);
  const getIdempotencyKey = useCartStore((state) => state.getIdempotencyKey);

  const items = cartState?.items || [];
  const orderNote = cartState?.orderNote || '';
  const idempotencyKey = cartState?.idempotencyKey || '';

  const totalItems = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotalPaise = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const getItemQty = (itemId: string): number => {
    const found = items.find((i) => i.id === itemId);
    return found ? found.qty : 0;
  };

  const getItemNote = (itemId: string): string => {
    const found = items.find((i) => i.id === itemId);
    return found?.note || '';
  };

  return {
    items,
    orderNote,
    idempotencyKey,
    totalItems,
    subtotalPaise,
    getItemQty,
    getItemNote,
    getIdempotencyKey: () => getIdempotencyKey(slug),
    addItem: (
      item: {
        id: string;
        name: string;
        price: number;
        isVeg?: boolean;
        imageUrl?: string | null;
      },
      note?: string
    ) => addItem(slug, item, note),
    updateQty: (itemId: string, delta: number) => updateQty(slug, itemId, delta),
    removeItem: (itemId: string) => removeItem(slug, itemId),
    removeItemByName: (name: string) => removeItemByName(slug, name),
    setItemNote: (itemId: string, note: string) => setItemNote(slug, itemId, note),
    setOrderNote: (note: string) => setOrderNote(slug, note),
    clearCart: () => clearCart(slug),
  };
}
