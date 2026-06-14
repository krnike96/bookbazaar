// server/context/context.ts
import { NextRequest } from 'next/server';
import { GraphQLContext } from './types';
import { AuthService } from '../sevices/AuthService';
import { BookService } from '../sevices/BookService'
import { Role } from '../../generated/prisma/enums';

// Instantiate our core services as singletons
const authService = new AuthService();
const bookService = new BookService();

/**
 * Context Factory
 * Parses HTTP headers and constructs our Dependency Injection container for each request.
 */
export async function createContext(req: NextRequest): Promise<GraphQLContext> {
  // 1. Extract authorization credentials from headers
  const authHeader = req.headers.get('authorization') || '';
  
  let userId: string | null = null;
  let userRole: Role | null = null;

  // 2. Perform live token verification
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.replace('Bearer ', '').trim();
    const payload = await authService.validateToken(token);
    if (payload) {
      userId = payload.userId;
      userRole = payload.role as Role;
      console.debug(`[GraphQL Context] Verified Session context for User: ${userId} (${userRole})`);
    }
  }

  // 3. Assemble the DI container, swapping out the old book stubs for our live instance
  return {
    userId,
    userRole,
    services: {
      auth: authService,
      book: bookService, // Attached securely to the execution architecture
      cart: {
        getCart: async () => { throw new Error('CartService.getCart not implemented'); },
        addItem: async () => { throw new Error('CartService.addItem not implemented'); },
        removeItem: async () => { throw new Error('CartService.removeItem not implemented'); },
        updateQuantity: async () => { throw new Error('CartService.updateQuantity not implemented'); },
        clearCart: async () => { throw new Error('CartService.clearCart not implemented'); },
      },
      orderPayment: {
        createOrder: async () => { throw new Error('OrderPaymentService.createOrder not implemented'); },
        verifyPayment: async () => { throw new Error('OrderPaymentService.verifyPayment not implemented'); },
        getUserOrders: async () => { throw new Error('OrderPaymentService.getUserOrders not implemented'); },
      },
    },
  };
}