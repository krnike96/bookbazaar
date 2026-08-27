// server/services/CartService.ts
import { prisma } from '../../lib/prisma';
import { ICartService } from '../context/types';

export class CartService implements ICartService {
  /**
   * Helper utility to guarantee a user has an active Cart record in the system.
   * If a cart doesn't exist yet, it initializes one dynamically.
   */
  private async ensureCartExists(userId: string) {
    return prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  /**
   * Resolves the full cart session along with all nested items and book metadata.
   */
  async getCart(userId: string): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to inspect a cart.');
    
    await this.ensureCartExists(userId);

    return prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            book: {
              include: {
                category: true,
              },
            },
          },
          orderBy: {
            id: 'asc', // Swapped to id to guarantee a clean compile and stable ordering
          },
        },
      },
    });
  }

  /**
   * Safe transaction method to inject an item into the user's shopping cart.
   */
  async addItem(userId: string, bookId: string, quantity: number): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to modify a cart.');
    if (quantity <= 0) throw new Error('Item inclusion quantity must be greater than zero.');

    // 1. Structural Check: Ensure target book exists and verify current physical stock bounds
    const book = await prisma.book.findUnique({ where: { id: bookId } });
    if (!book) throw new Error('The requested book inventory item does not exist.');
    if (book.stock < quantity) {
      throw new Error(`Inadequate inventory. Only ${book.stock} copies remain available.`);
    }

    // 2. Fetch or create user cart instance
    const cart = await this.ensureCartExists(userId);

    // 3. Inspect if the item is already added to aggregate quantities natively
    const existingItem = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, bookId },
    });

    if (existingItem) {
      const targetQuantity = existingItem.quantity + quantity;
      if (book.stock < targetQuantity) {
        throw new Error(`Inadequate inventory. Your total cart request (${targetQuantity}) exceeds current stock (${book.stock}).`);
      }

      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: targetQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          bookId,
          quantity,
        },
      });
    }

    return this.getCart(userId);
  }

  /**
   * Updates the exact row quantity of a line item sitting inside the cart.
   */
  async updateQuantity(userId: string, itemId: string, quantity: number): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to adjust quantities.');
    if (quantity <= 0) throw new Error('Quantity must be greater than zero. Use remove to clear items.');

    // 1. Locate current line item entry
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { book: true, cart: true },
    });

    if (!cartItem) throw new Error('The target cart line item could not be located.');
    if (cartItem.cart.userId !== userId) {
      throw new Error('The target cart line item could not be located.');
    }

    // 2. Bound check stock ceilings
    if (cartItem.book.stock < quantity) {
      throw new Error(`Inadequate inventory. Only ${cartItem.book.stock} copies remain available.`);
    }

    // 3. Perform atomic persistence updates
    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    return this.getCart(userId);
  }

  /**
   * Extricates an entire item row straight from the shopping session.
   */
  async removeItem(userId: string, itemId: string): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to drop cart items.');

    const cartItem = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!cartItem) throw new Error('The target cart line item does not exist.');
    if (cartItem.cart.userId !== userId) {
      throw new Error('The target cart line item does not exist.');
    }

    await prisma.cartItem.delete({
      where: { id: itemId },
    });

    return this.getCart(userId);
  }

  /**
   * Flushes out all active items inside a user session cart cleanly.
   */
  async clearCart(userId: string): Promise<unknown> {
    if (!userId) throw new Error('Authentication required to clear cart state data.');
    
    const cart = await this.ensureCartExists(userId);
    
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return this.getCart(userId);
  }
}