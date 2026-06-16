// server/context/types.ts
import { Role } from '../../generated/prisma/enums';
import { BookFilters } from '../sevices/BookService'; // Import the extended filter type

// Forward interface contracts to satisfy Dependency Inversion (DIP)
export interface IAuthService {
  signup(input: unknown): Promise<unknown>;
  login(input: unknown): Promise<unknown>;
  validateToken(token: string): Promise<unknown>;
}

export interface IBookService {
  // Updated to use BookFilters (which includes optional sort)
  findMany(filters?: BookFilters): Promise<unknown[]>;
  findOne(id: string): Promise<unknown>;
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
  };
}