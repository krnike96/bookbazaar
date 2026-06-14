// server/context/context.ts
import { NextRequest } from 'next/server';
import { GraphQLContext } from './types';

/**
 * Context Factory
 * Parses HTTP headers and constructs our Dependency Injection container for each request.
 */
export async function createContext(req: NextRequest): Promise<GraphQLContext> {
  // 1. Extract authorization credentials from headers
  const authHeader = req.headers.get('authorization') || '';
  
  const userId: string | null = null;
  const userRole: null = null;

  // Temporary check to prevent "unused variable" compilation errors before Phase 2
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.replace('Bearer ', '').trim();
    // This console log satisfies the compiler that 'token' is being read
    console.debug(`[GraphQL Context] Incoming auth attempt token length: ${token.length}`);
  }

  // 2. Assemble the DI container using type-compliant stubs.
  return {
    userId,
    userRole,
    services: {
      auth: {
        signup: async () => { throw new Error('AuthService.signup not implemented'); },
        login: async () => { throw new Error('AuthService.login not implemented'); },
        validateToken: async () => { throw new Error('AuthService.validateToken not implemented'); },
      },
      book: {
        findMany: async () => { throw new Error('BookService.findMany not implemented'); },
        findOne: async () => { throw new Error('BookService.findOne not implemented'); },
      },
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