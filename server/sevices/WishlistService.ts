// server/sevices/WishlistService.ts
import { prisma } from '../../lib/prisma';

export class WishlistService {
  /**
   * Adds the book to the user's wishlist if not already present, or
   * removes it if it is. Returns true if the book is now wishlisted,
   * false if it was just removed.
   */
  async toggleWishlist(userId: string, bookId: string): Promise<boolean> {
    const existing = await prisma.wishlist.findUnique({
      where: { userId_bookId: { userId, bookId } },
    });

    if (existing) {
      await prisma.wishlist.delete({ where: { id: existing.id } });
      return false;
    }

    await prisma.wishlist.create({ data: { userId, bookId } });
    return true;
  }

  /**
   * Returns the full Book records currently on the user's wishlist,
   * most recently added first.
   */
  async getWishlist(userId: string): Promise<unknown[]> {
    const entries = await prisma.wishlist.findMany({
      where: { userId },
      include: { book: { include: { category: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return entries.map((entry) => entry.book);
  }
}
