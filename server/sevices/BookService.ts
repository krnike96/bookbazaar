// server/services/BookService.ts
import { prisma } from '../../lib/prisma';
import { IBookService } from '../context/types';
import { Prisma } from '../../generated/prisma/client';

// Extended filter type with sort option
export interface BookFilters {
  categoryId?: string;
  search?: string;
  sort?: 'PRICE_ASC' | 'PRICE_DESC' | 'CREATED_DESC';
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
  async findMany(filters: BookFilters = {}, skip?: number, take?: number): Promise<unknown[]> {
    const { categoryId, search, sort } = filters;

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

    let orderBy: Prisma.BookOrderByWithRelationInput = { createdAt: 'desc' };

    if (sort === 'PRICE_ASC') {
      orderBy = { price: 'asc' };
    } else if (sort === 'PRICE_DESC') {
      orderBy = { price: 'desc' };
    }

    return prisma.book.findMany({
      where: whereClause,
      include: { category: true },
      orderBy,
      skip: skip || 0,
      take: Math.min(Math.max(take || 12, 1), 60),
    });
  }

  /**
   * Paginated admin books query with total count.
   */
  async findManyAdmin(
    filters: BookFilters = {},
    skip?: number,
    take?: number,
    sortField?: string,
    sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC'
  ): Promise<{ items: unknown[]; total: number }> {
    const { categoryId, search } = filters;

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

    // Build orderBy – convert sortOrder to lowercase if uppercase
    let orderBy: Prisma.BookOrderByWithRelationInput = { createdAt: 'desc' };
    if (sortField) {
      const allowedFields = ['title', 'author', 'price', 'stock', 'createdAt'];
      if (allowedFields.includes(sortField)) {
        const orderDir = sortOrder ? sortOrder.toLowerCase() : 'desc';
        orderBy = { [sortField]: orderDir } as Prisma.BookOrderByWithRelationInput;
      }
    }

    const [items, total] = await prisma.$transaction([
      prisma.book.findMany({
        where: whereClause,
        include: { category: true },
        orderBy,
        skip: skip || 0,
        take: Math.min(Math.max(take || 10, 1), 100),
      }),
      prisma.book.count({ where: whereClause }),
    ]);

    return { items, total };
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
      include: { category: true },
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
      orderBy: { name: 'asc' },
    });
  }

  // ---- Admin CRUD operations for Books ----

  /**
   * Creates a new book in the inventory.
   */
  async create(input: BookCreateInput): Promise<unknown> {
    const { title, author, description, price, stock, coverImage, categoryId } = input;

    if (!title || !author || !description || price === undefined || stock === undefined || !categoryId) {
      throw new Error('Missing required fields for book creation.');
    }

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new Error(`Category with id '${categoryId}' does not exist.`);
    }

    const existing = await prisma.book.findUnique({
      where: { title_author: { title, author } },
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

    const existingBook = await prisma.book.findUnique({ where: { id } });
    if (!existingBook) {
      throw new Error(`Book with id '${id}' not found.`);
    }

    if (input.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!category) {
        throw new Error(`Category with id '${input.categoryId}' does not exist.`);
      }
    }

    if (input.title !== undefined || input.author !== undefined) {
      const effectiveTitle = input.title ?? existingBook.title;
      const effectiveAuthor = input.author ?? existingBook.author;
      const conflict = await prisma.book.findUnique({
        where: { title_author: { title: effectiveTitle, author: effectiveAuthor } },
      });
      if (conflict && conflict.id !== id) {
        throw new Error(`Another book with title "${effectiveTitle}" and author "${effectiveAuthor}" already exists.`);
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

  async bulkAdjustStock(bookIds: string[], delta: number): Promise<unknown[]> {
    if (!bookIds || bookIds.length === 0) throw new Error('Book IDs are required.');

    const books = await prisma.book.findMany({
      where: { id: { in: bookIds } },
      select: { id: true, stock: true },
    });

    await prisma.$transaction(
      books.map((book) =>
        prisma.book.update({
          where: { id: book.id },
          data: { stock: Math.max(0, book.stock + delta) },
        })
      )
    );

    return prisma.book.findMany({
      where: { id: { in: bookIds } },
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

    const existingBook = await prisma.book.findUnique({ where: { id } });
    if (!existingBook) {
      throw new Error(`Book with id '${id}' not found.`);
    }

    return prisma.book.delete({
      where: { id },
      include: { category: true },
    });
  }

  // ---- Category Management (Admin) ----

  /**
   * Creates a new category.
   * Ensures the category name is unique.
   */
  async createCategory(name: string, description?: string): Promise<unknown> {
    if (!name || name.trim().length === 0) {
      throw new Error('Category name is required.');
    }

    const existing = await prisma.category.findUnique({
      where: { name: name.trim() },
    });
    if (existing) {
      throw new Error(`Category with name "${name}" already exists.`);
    }

    return prisma.category.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
      },
    });
  }

  /**
   * Updates an existing category by ID.
   * If name is provided, ensures uniqueness (excluding the current category).
   */
  async updateCategory(id: string, name?: string, description?: string): Promise<unknown> {
    if (!id) {
      throw new Error('Category ID is required for update.');
    }

    const existingCategory = await prisma.category.findUnique({ where: { id } });
    if (!existingCategory) {
      throw new Error(`Category with id '${id}' not found.`);
    }

    const updateData: { name?: string; description?: string | null } = {};

    if (name !== undefined) {
      if (name.trim().length === 0) {
        throw new Error('Category name cannot be empty.');
      }
      const conflict = await prisma.category.findUnique({
        where: { name: name.trim() },
      });
      if (conflict && conflict.id !== id) {
        throw new Error(`Another category with name "${name}" already exists.`);
      }
      updateData.name = name.trim();
    }

    if (description !== undefined) {
      updateData.description = description.trim() || null;
    }

    return prisma.category.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * Deletes a category by ID.
   * Prevents deletion if there are books associated with this category.
   */
  async deleteCategory(id: string): Promise<unknown> {
    if (!id) {
      throw new Error('Category ID is required for deletion.');
    }

    const category = await prisma.category.findUnique({
      where: { id },
      include: { books: { take: 1 } },
    });

    if (!category) {
      throw new Error(`Category with id '${id}' not found.`);
    }

    if (category.books.length > 0) {
      throw new Error(
        `Cannot delete category "${category.name}" because it has associated books. Please reassign or delete the books first.`
      );
    }

    return prisma.category.delete({
      where: { id },
    });
  }
}