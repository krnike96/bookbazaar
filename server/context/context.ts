// server/context/context.ts
import { NextRequest } from 'next/server';
import { GraphQLContext } from './types';
import { AuthService } from '../sevices/AuthService';
import { BookService } from '../sevices/BookService';
import { CartService } from '../sevices/CartService';
import { OrderPaymentService } from '../sevices/OrderPaymentService';
import { AddressService } from '../sevices/AddressService';
import { WishlistService } from '../sevices/WishlistService';
import { Role } from '../../generated/prisma/enums';

// Instantiate our core services as singletons
const authService = new AuthService();
const bookService = new BookService();
const cartService = new CartService();
const orderPaymentService = new OrderPaymentService();
const addressService = new AddressService();
const wishlistService = new WishlistService();

/**
 * Context Factory
 * Parses HTTP headers and constructs our Dependency Injection container for each request.
 */
export async function createContext(req: NextRequest): Promise<GraphQLContext> {
  const authHeader = req.headers.get('authorization') || '';
  
  let userId: string | null = null;
  let userRole: Role | null = null;

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.replace('Bearer ', '').trim();
    const payload = await authService.validateToken(token);
    if (payload) {
      userId = payload.userId;
      userRole = payload.role as Role;
      console.debug(`[GraphQL Context] Verified Session context for User: ${userId} (${userRole})`);
    }
  }

  return {
    userId,
    userRole,
    services: {
      auth: authService,
      book: bookService,
      cart: cartService,
      orderPayment: orderPaymentService,
      address: addressService,
      wishlist: wishlistService,
    },
  };
}