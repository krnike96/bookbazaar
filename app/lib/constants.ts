export const BOOKBAZAAR_TOKEN_KEY = 'bookbazaar_token';

export const DEFAULT_COUNTRY = 'India';

export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

export const PINCODE_LENGTH = 6;
export const PHONE_NUMBER_LENGTH = 10;
export const PINCODE_DEBOUNCE_MS = 500;

export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  LOGIN: '/login',
  SIGNUP: '/signup',
  PROFILE: '/profile',
  ORDERS: '/orders',
  CHECKOUT: '/checkout',
  BOOK: (id: string) => `/book/${id}`,
  ADMIN: '/admin',
  ADMIN_BOOKS: '/admin/books',
  ADMIN_ORDERS: '/admin/orders',
  ADMIN_USERS: '/admin/users',
  ADMIN_CATEGORIES: '/admin/categories',
} as const;

export const ORDER_STATUS_OPTIONS = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_OPTIONS)[number];

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: 'text-text-muted',
  PROCESSING: 'text-accent-cta',
  SHIPPED: 'text-accent-cta',
  DELIVERED: 'text-green-700',
  CANCELLED: 'text-red-600',
};
