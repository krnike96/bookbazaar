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

  enum OrderStatus {
    PENDING
    PROCESSING
    SHIPPED
    DELIVERED
    CANCELLED
  }

  enum PaymentStatus {
    PENDING
    SUCCESS
    FAILED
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

  type OrderItem {
    id: ID!
    quantity: Int!
    price: Float!
    book: Book!
  }

  type Payment {
    id: ID!
    orderId: ID!
    status: PaymentStatus!
    amount: Float!
    razorpayOrderId: String
    razorpayPaymentId: String
  }

  type Order {
    id: ID!
    userId: ID!
    totalAmount: Float!
    status: OrderStatus!
    items: [OrderItem!]!
    payment: Payment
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

  type CheckoutResponse {
    id: ID!
    totalAmount: Float!
    razorpayOrderId: String!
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

    # Order Queries
    getUserOrders: [Order!]!
  }

  type Mutation {
    signup(input: SignupInput!): AuthResponse!
    login(input: LoginInput!): AuthResponse!

    # Cart Mutations
    addItemToCart(bookId: ID!, quantity: Int!): Cart!
    updateCartItemQuantity(itemId: ID!, quantity: Int!): Cart!
    removeItemFromCart(itemId: ID!): Cart!
    clearCart: Cart!

    # Order Mutations
    createOrder(address: String!, city: String!, postalCode: String!, phone: String!): CheckoutResponse!
    verifyPayment(orderId: ID!, razorpayPaymentId: String!, razorpaySignature: String!): Order!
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

    getCart: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to view your cart.');
      return context.services.cart.getCart(context.userId);
    },

    /**
     * Resolves history of orders placed by the current user session
     */
    getUserOrders: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required to view order history.');
      return context.services.orderPayment.getUserOrders(context.userId);
    },
  },

  Mutation: {
    signup: async (_parent: unknown, { input }: { input: SignupInput }, context: GraphQLContext) => {
      return context.services.auth.signup(input);
    },

    login: async (_parent: unknown, { input }: { input: LoginInput }, context: GraphQLContext) => {
      return context.services.auth.login(input);
    },

    addItemToCart: async (
      _parent: unknown,
      { bookId, quantity }: { bookId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify your cart.');
      return context.services.cart.addItem(context.userId, bookId, quantity);
    },

    updateCartItemQuantity: async (
      _parent: unknown,
      { itemId, quantity }: { itemId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify item quantities.');
      return context.services.cart.updateQuantity(context.userId, itemId, quantity);
    },

    removeItemFromCart: async (
      _parent: unknown,
      { itemId }: { itemId: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to drop items.');
      return context.services.cart.removeItem(context.userId, itemId);
    },

    clearCart: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to clear your cart.');
      return context.services.cart.clearCart(context.userId);
    },

    /**
     * Converts items inside cart into a PENDING checkout order snapshot
     * Passes the full args (address, city, etc.) to the service (even if not used yet).
     */
    createOrder: async (_parent: unknown, args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to execute checkout.');
      return context.services.orderPayment.createOrder(context.userId, args);
    },

    /**
     * Validates and processes a successful Razorpay gateway settlement callback
     */
    verifyPayment: async (
      _parent: unknown,
      { orderId, razorpayPaymentId, razorpaySignature }: { orderId: string; razorpayPaymentId: string; razorpaySignature: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to verify payments.');
      return context.services.orderPayment.verifyPayment(context.userId, {
        orderId,
        razorpayPaymentId,
        razorpaySignature,
      });
    },
  },
};