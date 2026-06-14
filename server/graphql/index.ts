// server/graphql/index.ts
import { prisma } from '../../lib/prisma';
import { GraphQLContext } from '../context/types';
import { SignupInput, LoginInput } from '../sevices/AuthService';
import { BookService, BookFilters } from '../sevices/BookService';

/**
 * Complete Book Bazaar GraphQL Schema Definitions
 */
export const typeDefs = `#graphql
  enum Role {
    USER
    ADMIN
  }

  type User {
    id: ID!
    name: String!
    email: String!
    role: Role!
  }

  type Category {
    id: ID!
    name: String!
    description: String
  }

  type Book {
    id: ID!
    title: String!
    author: String!
    description: String!
    price: Float!
    stock: Int!
    coverImage: String
    category: Category!
  }

  type AuthResponse {
    token: String!
    user: User!
  }

  input SignupInput {
    name: String!
    email: String!
    password: String!
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input BookFiltersInput {
    categoryId: ID
    search: String
  }

  type Query {
    healthCheck: String!
    me: User
    
    # Catalog Queries
    books(filters: BookFiltersInput): [Book!]!
    book(id: ID!): Book!
    categories: [Category!]!
  }

  type Mutation {
    signup(input: SignupInput!): AuthResponse!
    login(input: LoginInput!): AuthResponse!
  }
`;

/**
 * Central Operational Resolvers
 */
export const resolvers = {
  Query: {
    healthCheck: () => {
      return 'Book Bazaar Core GraphQL Engine is fully operational.';
    },
    
    me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) return null;
      return prisma.user.findUnique({ where: { id: context.userId } });
    },

    /**
     * Resolves multiple books, applying optional filters if provided.
     */
    books: async (
      _parent: unknown,
      { filters }: { filters?: BookFilters },
      context: GraphQLContext
    ) => {
      return context.services.book.findMany(filters || {});
    },

    /**
     * Resolves a single book record by its unique primary ID.
     */
    book: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.book.findOne(id);
    },

    /**
     * Resolves all structural inventory categories.
     */
    categories: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      // Cast cleanly to the concrete BookService class instead of using 'any'
      return (context.services.book as BookService).categories();
    },
  },

  Mutation: {
    signup: async (_parent: unknown, { input }: { input: SignupInput }, context: GraphQLContext) => {
      return context.services.auth.signup(input);
    },

    login: async (_parent: unknown, { input }: { input: LoginInput }, context: GraphQLContext) => {
      return context.services.auth.login(input);
    },
  },
};