// server/services/BookService.ts
import { prisma } from '../../lib/prisma';
import { IBookService } from '../context/types';
import { Prisma } from '../../generated/prisma/client';

// Strict domain type contract for incoming catalog filters
export interface BookFilters {
  categoryId?: string;
  search?: string;
}

export class BookService implements IBookService {
  /**
   * Retrieves a filtered selection of books from the inventory.
   */
  async findMany(filters: BookFilters = {}): Promise<unknown[]> {
    const { categoryId, search } = filters;
    
    // Construct a strongly-typed Prisma clause using the generated schema type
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

    return prisma.book.findMany({
      where: whereClause,
      include: {
        category: true, // Eagerly load relation data to prevent N+1 query patterns
      },
      orderBy: {
        createdAt: 'desc', // Return newly arrived books first
      },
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
   * Useful for navigation bars and filter dropdowns.
   */
  async categories(): Promise<unknown[]> {
    return prisma.category.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  }
}