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

// Input types for admin book mutations
export interface BookCreateInput {
  title: string;
  author: string;
  description: string;
  price: number;
  stock: number;
  coverImage?: string | null;
  categoryId: string;
}

export interface BookUpdateInput {
  title?: string;
  author?: string;
  description?: string;
  price?: number;
  stock?: number;
  coverImage?: string | null;
  categoryId?: string;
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

  // ---- Admin CRUD operations ----

  /**
   * Creates a new book in the inventory.
   */
  async create(input: BookCreateInput): Promise<unknown> {
    const { title, author, description, price, stock, coverImage, categoryId } = input;

    // Validate required fields
    if (!title || !author || !description || price === undefined || stock === undefined || !categoryId) {
      throw new Error('Missing required fields for book creation.');
    }

    // Check if category exists
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new Error(`Category with id '${categoryId}' does not exist.`);
    }

    // Ensure unique title+author combination
    const existing = await prisma.book.findUnique({
      where: {
        title_author: { title, author },
      },
    });
    if (existing) {
      throw new Error(`A book with title "${title}" and author "${author}" already exists.`);
    }

    return prisma.book.create({
      data: {
        title,
        author,
        description,
        price,
        stock,
        coverImage: coverImage ?? null,
        categoryId,
      },
      include: { category: true },
    });
  }

  /**
   * Updates an existing book by ID.
   */
  async update(id: string, input: BookUpdateInput): Promise<unknown> {
    if (!id) {
      throw new Error('Book ID is required for update.');
    }

    // Verify book exists
    const existingBook = await prisma.book.findUnique({ where: { id } });
    if (!existingBook) {
      throw new Error(`Book with id '${id}' not found.`);
    }

    // If categoryId is provided, validate it exists
    if (input.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!category) {
        throw new Error(`Category with id '${input.categoryId}' does not exist.`);
      }
    }

    // If title and author are both provided, ensure uniqueness (excluding current book)
    if (input.title && input.author) {
      const conflict = await prisma.book.findUnique({
        where: {
          title_author: { title: input.title, author: input.author },
        },
      });
      if (conflict && conflict.id !== id) {
        throw new Error(`Another book with title "${input.title}" and author "${input.author}" already exists.`);
      }
    }

    return prisma.book.update({
      where: { id },
      data: {
        title: input.title,
        author: input.author,
        description: input.description,
        price: input.price,
        stock: input.stock,
        coverImage: input.coverImage,
        categoryId: input.categoryId,
      },
      include: { category: true },
    });
  }

  /**
   * Deletes a book by ID.
   */
  async delete(id: string): Promise<unknown> {
    if (!id) {
      throw new Error('Book ID is required for deletion.');
    }

    // Verify book exists
    const existingBook = await prisma.book.findUnique({ where: { id } });
    if (!existingBook) {
      throw new Error(`Book with id '${id}' not found.`);
    }

    // Check if book is referenced in any cart or order items (optional, but we'll allow deletion with cascade)
    // The database has ON DELETE CASCADE for CartItem and RESTRICT for OrderItem (based on schema).
    // Prisma will throw if deletion violates foreign key constraints.
    return prisma.book.delete({
      where: { id },
      include: { category: true },
    });
  }
}