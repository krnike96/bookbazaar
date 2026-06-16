// server/services/BookService.ts
import { prisma } from '../../lib/prisma';
import { IBookService } from '../context/types';
import { Prisma } from '../../generated/prisma/client';

// Extended filter type with sort option
export interface BookFilters {
  categoryId?: string;
  search?: string;
  sort?: 'PRICE_ASC' | 'PRICE_DESC' | 'CREATED_DESC'; // default: CREATED_DESC
}

export class BookService implements IBookService {
  /**
   * Retrieves a filtered selection of books from the inventory,
   * with optional sorting.
   */
  async findMany(filters: BookFilters = {}): Promise<unknown[]> {
    const { categoryId, search, sort } = filters;

    // Construct the Prisma where clause
    const whereClause: Prisma.BookWhereInput = {};

    if (categoryId) {
      whereClause.categoryId = categoryId;
    }

    if (search) {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Build the orderBy based on the sort parameter
    let orderBy: Prisma.BookOrderByWithRelationInput = { createdAt: 'desc' }; // default

    if (sort === 'PRICE_ASC') {
      orderBy = { price: 'asc' };
    } else if (sort === 'PRICE_DESC') {
      orderBy = { price: 'desc' };
    }
    // else: keep default (CREATED_DESC) – which is the current behaviour

    return prisma.book.findMany({
      where: whereClause,
      include: {
        category: true, // Eagerly load relation data to prevent N+1
      },
      orderBy,
    });
  }

  /**
   * Locates a single specific book using its unique ID identifier.
   */
  async findOne(id: string): Promise<unknown> {
    if (!id) {
      throw new Error('A valid book ID must be supplied to locate a record.');
    }

    const book = await prisma.book.findUnique({
      where: { id },
      include: {
        category: true,
      },
    });

    if (!book) {
      throw new Error(`Book with identifier '${id}' could not be located.`);
    }

    return book;
  }

  /**
   * Extra domain-specific capability to fetch all structural categories.
   */
  async categories(): Promise<unknown[]> {
    return prisma.category.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  }
}