export type OrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'REJECTED'
  | 'CANCELLED';

export type UserRole =
  | 'OWNER'
  | 'MANAGER'
  | 'STAFF'
  | 'KITCHEN'
  | 'SUPER_ADMIN';

export interface StaffUser {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  role: UserRole;
  restaurantId?: string;
  restaurantName?: string;
  restaurantSlug?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: StaffUser;
  tokens: AuthTokens;
}

export interface RestaurantSettings {
  acceptingOrders: boolean;
  autoAccept: boolean;
  taxPercent: number;
  showPricesToCustomer: boolean;
  brandColor?: string | null;
}

export interface ApiMenuItem {
  id: string;
  name: string;
  description?: string | null;
  price: number; // in paise (e.g. 15000 = ₹150)
  displayOrder: number;
  isAvailable: boolean;
  imageUrl?: string | null;
  isVeg?: boolean;
}

export interface ApiCategory {
  id: string;
  name: string;
  displayOrder: number;
  items: ApiMenuItem[];
}

export interface PublicMenuResponse {
  restaurant: {
    name: string;
    slug: string;
    settings: RestaurantSettings;
  };
  table: {
    tableNumber: string;
    capacity?: number;
    isOccupied?: boolean;
    status?: 'FILLED' | 'BLANK';
  };
  menu: ApiCategory[];
}

export interface OrderItemInput {
  menuItemId: string;
  qty: number;
  note?: string;
}

export interface CreateOrderPayload {
  slug: string;
  tableToken: string;
  items: OrderItemInput[];
  customerNote?: string;
  customerName?: string;
  customerPhone?: string;
  idempotencyKey: string;
}

export interface CreateOrderSuccessResponse {
  orderId: string;
  orderNo: number;
  accessToken: string;
  status: OrderStatus;
  sessionId: string;
}

export interface TableSessionOrderItem {
  name: string;
  price: number;
  quantity: number;
  notes?: string | null;
}

export interface TableSessionOrder {
  id: string;
  orderNo: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
  subtotal: number;
  tax: number;
  total: number;
  customerName?: string | null;
  customerPhone?: string | null;
  customerNote?: string | null;
  rejectReason?: string | null;
  cancelledBy?: string | null;
  items: TableSessionOrderItem[];
}

export interface TableOrdersResponse {
  restaurantName: string;
  tableNumber: string;
  session: {
    id: string;
    openedAt: string;
    lastOrderAt: string;
  } | null;
  orders: TableSessionOrder[];
  nextCursor?: string | null;
}

export interface RestaurantTable {
  id: string;
  tableNumber: string;
  capacity: number;
  isActive: boolean;
  qrCodeUrl?: string;
  currentSession?: {
    id: string;
    openedAt: string;
    orders: TableSessionOrder[];
  } | null;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  details?: any;
}
