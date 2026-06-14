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

  type CartItem {
    id: ID!
    quantity: Int!
    book: Book!
  }

  type Cart {
    id: ID!
    userId: ID!
    items: [CartItem!]!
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

    # Cart Queries
    getCart: Cart!
  }

  type Mutation {
    signup(input: SignupInput!): AuthResponse!
    login(input: LoginInput!): AuthResponse!

    # Cart Mutations
    addItemToCart(bookId: ID!, quantity: Int!): Cart!
    updateCartItemQuantity(itemId: ID!, quantity: Int!): Cart!
    removeItemFromCart(itemId: ID!): Cart!
    clearCart: Cart!
  }
`;

/**
 * Central Operational Resolvers
 */
export const resolvers = {
  Query: {
    healthCheck: () => 'Book Bazaar Core GraphQL Engine is fully operational.',
    
    me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) return null;
      return prisma.user.findUnique({ where: { id: context.userId } });
    },

    books: async (_parent: unknown, { filters }: { filters?: BookFilters }, context: GraphQLContext) => {
      return context.services.book.findMany(filters || {});
    },

    book: async (_parent: unknown, { id }: { id: string }, context: GraphQLContext) => {
      return context.services.book.findOne(id);
    },

    categories: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      return (context.services.book as BookService).categories();
    },

    /**
     * Resolves the authenticated user's current shopping cart state.
     */
    getCart: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to view your cart.');
      return context.services.cart.getCart(context.userId);
    },
  },

  Mutation: {
    signup: async (_parent: unknown, { input }: { input: SignupInput }, context: GraphQLContext) => {
      return context.services.auth.signup(input);
    },

    login: async (_parent: unknown, { input }: { input: LoginInput }, context: GraphQLContext) => {
      return context.services.auth.login(input);
    },

    /**
     * Adds a specific book product to the active user's cart session.
     */
    addItemToCart: async (
      _parent: unknown,
      { bookId, quantity }: { bookId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify your cart.');
      return context.services.cart.addItem(context.userId, bookId, quantity);
    },

    /**
     * Changes row count quantity of an existing line item sitting in the cart.
     */
    updateCartItemQuantity: async (
      _parent: unknown,
      { itemId, quantity }: { itemId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify item quantities.');
      return context.services.cart.updateQuantity(context.userId, itemId, quantity);
    },

    /**
     * Drops a full line item straight out of the session cart.
     */
    removeItemFromCart: async (
      _parent: unknown,
      { itemId }: { itemId: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to drop items.');
      return context.services.cart.removeItem(context.userId, itemId);
    },

    /**
     * Resets the entire shopping cart session back to zero entries.
     */
    clearCart: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to clear your cart.');
      return context.services.cart.clearCart(context.userId);
    },
  },
};