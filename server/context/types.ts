// server/context/types.ts
import { Role, OrderStatus } from '../../generated/prisma/enums';
import { BookFilters, BookCreateInput, BookUpdateInput } from '../sevices/BookService';
import { AddressInput, UpdateAddressInput } from '../sevices/AddressService';

// Forward interface contracts to satisfy Dependency Inversion (DIP)
export interface IAuthService {
  signup(input: unknown): Promise<unknown>;
  login(input: unknown): Promise<unknown>;
  validateToken(token: string): Promise<unknown>;
  // Admin methods
  getAllUsers(): Promise<unknown[]>;
  getAllUsersAdmin(skip?: number, take?: number, sortField?: string, sortOrder?: 'asc' | 'desc'): Promise<{ items: unknown[]; total: number }>;
  updateUserRole(id: string, role: string): Promise<unknown>;
  deleteUser(id: string): Promise<unknown>;
}

export interface IBookService {
  findMany(filters?: BookFilters): Promise<unknown[]>;
  findOne(id: string): Promise<unknown>;
  // Admin book methods
  create(input: BookCreateInput): Promise<unknown>;
  update(id: string, input: BookUpdateInput): Promise<unknown>;
  delete(id: string): Promise<unknown>;
  // Additional domain method
  categories(): Promise<unknown[]>;
  // Admin category methods
  createCategory(name: string, description?: string): Promise<unknown>;
  updateCategory(id: string, name?: string, description?: string): Promise<unknown>;
  deleteCategory(id: string): Promise<unknown>;
  // Paginated admin books
  findManyAdmin(filters?: BookFilters, skip?: number, take?: number, sortField?: string, sortOrder?: 'asc' | 'desc'): Promise<{ items: unknown[]; total: number }>;
}

export interface ICartService {
  getCart(userId: string): Promise<unknown>;
  addItem(userId: string, bookId: string, quantity: number): Promise<unknown>;
  removeItem(userId: string, bookId: string): Promise<unknown>;
  updateQuantity(userId: string, bookId: string, quantity: number): Promise<unknown>;
  clearCart(userId: string): Promise<unknown>;
}

export interface IOrderPaymentService {
  createOrder(userId: string, checkoutData: unknown): Promise<unknown>;
  verifyPayment(userId: string, input: unknown): Promise<unknown>;
  getUserOrders(userId: string): Promise<unknown[]>;
  // Admin methods
  getAllOrders(status?: OrderStatus): Promise<unknown[]>;
  getAllOrdersAdmin(status?: OrderStatus, skip?: number, take?: number, sortField?: string, sortOrder?: 'asc' | 'desc'): Promise<{ items: unknown[]; total: number }>;
  updateOrderStatus(orderId: string, status: OrderStatus): Promise<unknown>;
  // Dashboard stats
  getDashboardStats(): Promise<{ totalUsers: number; totalOrders: number; totalBooks: number; totalRevenue: number }>;
}

export interface IAddressService {
  getUserAddresses(userId: string): Promise<unknown[]>;
  getAddressById(id: string, userId: string): Promise<unknown>;
  createAddress(userId: string, input: AddressInput): Promise<unknown>;
  updateAddress(id: string, userId: string, input: UpdateAddressInput): Promise<unknown>;
  deleteAddress(id: string, userId: string): Promise<unknown>;
  setDefaultAddress(userId: string, id: string): Promise<unknown>;
}

export interface IWishlistService {
  toggleWishlist(userId: string, bookId: string): Promise<boolean>;
  getWishlist(userId: string): Promise<unknown[]>;
}

// Global Dependency Injection Container Contract for GraphQL
export interface GraphQLContext {
  userId: string | null;
  userRole: Role | null;
  services: {
    auth: IAuthService;
    book: IBookService;
    cart: ICartService;
    orderPayment: IOrderPaymentService;
    address: IAddressService;
    wishlist: IWishlistService;
  };
}