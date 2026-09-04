// server/graphql/index.ts
import { prisma } from '../../lib/prisma';
import { GraphQLContext } from '../context/types';
import { SignupInput, LoginInput } from '../sevices/AuthService';
import { BookService, BookFilters, BookCreateInput, BookUpdateInput } from '../sevices/BookService';
import { OrderPaymentService } from '../sevices/OrderPaymentService';
import { AddressInput, UpdateAddressInput } from '../sevices/AddressService';
import { OrderStatus } from '../../generated/prisma/enums';
import { PHONE_NUMBER_REGEX } from '../utils/constants';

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

  enum BookSort {
    PRICE_ASC
    PRICE_DESC
    CREATED_DESC
  }

  enum SortOrder {
    ASC
    DESC
  }

  type UserCount {
    orders: Int!
    addresses: Int!
  }

  type User {
    id: ID!
    name: String!
    email: String!
    role: Role!
    phone: String
    addresses: [Address!]!
    createdAt: DateTime!
    updatedAt: DateTime!
    _count: UserCount!
  }

  type Category {
    id: ID!
    name: String!
    description: String
    createdAt: DateTime!
    updatedAt: DateTime!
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
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Address {
    id: ID!
    userId: ID!
    label: String
    addressLine1: String!
    addressLine2: String
    city: String!
    state: String!
    postalCode: String!
    country: String!
    isDefault: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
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

  type OrderStatusHistory {
    id: ID!
    status: OrderStatus!
    note: String
    createdAt: DateTime!
  }

  type Order {
    id: ID!
    userId: ID!
    user: User!
    totalAmount: Float!
    status: OrderStatus!
    shippingAddressLine1: String
    shippingCity: String
    shippingPostalCode: String
    contactPhone: String
    items: [OrderItem!]!
    payment: Payment
    statusHistory: [OrderStatusHistory!]!
    createdAt: DateTime!
  }

  type AuthResponse {
    token: String!
    user: User!
  }

  input SignupInput {
    name: String!
    email: String!
    password: String!
    phone: String
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input BookFiltersInput {
    categoryId: ID
    search: String
    sort: BookSort
  }

  input BookCreateInput {
    title: String!
    author: String!
    description: String!
    price: Float!
    stock: Int!
    coverImage: String
    categoryId: ID!
  }

  input BookUpdateInput {
    title: String
    author: String
    description: String
    price: Float
    stock: Int
    coverImage: String
    categoryId: ID
  }

  input AddressInput {
    label: String
    addressLine1: String!
    addressLine2: String
    city: String!
    state: String!
    postalCode: String!
    country: String
  }

  input UpdateAddressInput {
    label: String
    addressLine1: String
    addressLine2: String
    city: String
    state: String
    postalCode: String
    country: String
    isDefault: Boolean
  }

  type CheckoutResponse {
    id: ID!
    totalAmount: Float!
    razorpayOrderId: String!
  }

  # ----- Admin Paginated Results -----
  type AdminBooksResult {
    items: [Book!]!
    totalCount: Int!
  }

  type AdminOrdersResult {
    items: [Order!]!
    totalCount: Int!
  }

  type AdminUsersResult {
    items: [User!]!
    totalCount: Int!
  }

  type DashboardStats {
    totalUsers: Int!
    totalOrders: Int!
    totalBooks: Int!
    totalRevenue: Float!
  }

  scalar DateTime

  type Query {
    healthCheck: String!
    me: User
    books(filters: BookFiltersInput, skip: Int, take: Int): [Book!]!
    book(id: ID!): Book!
    categories: [Category!]!
    getCart: Cart!
    getUserOrders: [Order!]!
    addresses: [Address!]!
    address(id: ID!): Address
    getWishlist: [Book!]!
    # Admin queries
    orders(status: OrderStatus): [Order!]!
    users: [User!]!
    # New admin paginated queries
    adminBooks(
      filters: BookFiltersInput
      skip: Int
      take: Int
      sortField: String
      sortOrder: SortOrder
    ): AdminBooksResult!
    adminOrders(
      status: OrderStatus
      skip: Int
      take: Int
      sortField: String
      sortOrder: SortOrder
      search: String
    ): AdminOrdersResult!
    adminUsers(
      skip: Int
      take: Int
      sortField: String
      sortOrder: SortOrder
    ): AdminUsersResult!
    dashboardStats: DashboardStats!
  }

  type Mutation {
    signup(input: SignupInput!): AuthResponse!
    login(input: LoginInput!): AuthResponse!
    updateUserPhone(phone: String!): User!
    toggleWishlist(bookId: ID!): Boolean!
    addItemToCart(bookId: ID!, quantity: Int!): Cart!
    updateCartItemQuantity(itemId: ID!, quantity: Int!): Cart!
    removeItemFromCart(itemId: ID!): Cart!
    clearCart: Cart!
    createOrder(address: String!, city: String!, postalCode: String!, phone: String!): CheckoutResponse!
    verifyPayment(orderId: ID!, razorpayPaymentId: String!, razorpaySignature: String!): Order!
    createBook(input: BookCreateInput!): Book!
    updateBook(id: ID!, input: BookUpdateInput!): Book!
    bulkAdjustStock(bookIds: [ID!]!, delta: Int!): [Book!]!
    deleteBook(id: ID!): Book!
    createAddress(input: AddressInput!): Address!
    updateAddress(id: ID!, input: UpdateAddressInput!): Address!
    deleteAddress(id: ID!): Address!
    setDefaultAddress(id: ID!): Address!
    updateOrderStatus(id: ID!, status: OrderStatus!): Order!
    bulkUpdateOrderStatus(orderIds: [ID!]!, status: OrderStatus!): [Order!]!
    # Admin user & category mutations
    updateUserRole(id: ID!, role: Role!): User!
    deleteUser(id: ID!): User!
    createCategory(name: String!, description: String): Category!
    updateCategory(id: ID!, name: String, description: String): Category!
    deleteCategory(id: ID!): Category!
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
      return prisma.user.findUnique({
        where: { id: context.userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          addresses: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    },

    books: async (
      _parent: unknown,
      { filters, skip, take }: { filters?: BookFilters; skip?: number; take?: number },
      context: GraphQLContext
    ) => {
      return (context.services.book as BookService).findMany(filters || {}, skip, take);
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

    getUserOrders: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required to view order history.');
      return context.services.orderPayment.getUserOrders(context.userId);
    },

    addresses: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.getUserAddresses(context.userId);
    },

    address: async (_parent: unknown, { id }: { id: string }, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.getAddressById(id, context.userId);
    },

    getWishlist: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.wishlist.getWishlist(context.userId);
    },

    // Admin queries
    orders: async (_parent: unknown, { status }: { status?: OrderStatus }, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.orderPayment.getAllOrders(status);
    },

    users: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.auth.getAllUsers();
    },

    // ----- New Admin Paginated Queries -----
    adminBooks: async (
      _parent: unknown,
      { filters, skip, take, sortField, sortOrder }: { filters?: BookFilters; skip?: number; take?: number; sortField?: string; sortOrder?: 'asc' | 'desc' },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      const result = await context.services.book.findManyAdmin(filters, skip, take, sortField, sortOrder);
      return {
        items: result.items,
        totalCount: result.total,
      };
    },

    adminOrders: async (
      _parent: unknown,
      { status, skip, take, sortField, sortOrder, search }: { status?: OrderStatus; skip?: number; take?: number; sortField?: string; sortOrder?: 'asc' | 'desc'; search?: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      const result = await (context.services.orderPayment as OrderPaymentService).getAllOrdersAdmin(status, skip, take, sortField, sortOrder, search);
      return {
        items: result.items,
        totalCount: result.total,
      };
    },

    adminUsers: async (
      _parent: unknown,
      { skip, take, sortField, sortOrder }: { skip?: number; take?: number; sortField?: string; sortOrder?: 'asc' | 'desc' },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      const result = await context.services.auth.getAllUsersAdmin(skip, take, sortField, sortOrder);
      return {
        items: result.items,
        totalCount: result.total,
      };
    },

    dashboardStats: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.orderPayment.getDashboardStats();
    },
  },

  Mutation: {
    signup: async (_parent: unknown, { input }: { input: SignupInput }, context: GraphQLContext) => {
      return context.services.auth.signup(input);
    },

    login: async (_parent: unknown, { input }: { input: LoginInput }, context: GraphQLContext) => {
      return context.services.auth.login(input);
    },

    updateUserPhone: async (
      _parent: unknown,
      { phone }: { phone: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (!PHONE_NUMBER_REGEX.test(phone)) {
        throw new Error('Phone number must be exactly 10 digits.');
      }
      return prisma.user.update({
        where: { id: context.userId },
        data: { phone },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          addresses: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    },

    toggleWishlist: async (
      _parent: unknown,
      { bookId }: { bookId: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.wishlist.toggleWishlist(context.userId, bookId);
    },

    // --- Cart Mutations (admin block) ---
    addItemToCart: async (
      _parent: unknown,
      { bookId, quantity }: { bookId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify your cart.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot add items to cart.');
      return context.services.cart.addItem(context.userId, bookId, quantity);
    },

    updateCartItemQuantity: async (
      _parent: unknown,
      { itemId, quantity }: { itemId: string; quantity: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to modify item quantities.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot modify cart quantities.');
      return context.services.cart.updateQuantity(context.userId, itemId, quantity);
    },

    removeItemFromCart: async (
      _parent: unknown,
      { itemId }: { itemId: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to drop items.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot remove items from cart.');
      return context.services.cart.removeItem(context.userId, itemId);
    },

    clearCart: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      if (!context.userId) throw new Error('Authentication is required to clear your cart.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot clear cart.');
      return context.services.cart.clearCart(context.userId);
    },

    // --- Order Mutations (admin block) ---
    createOrder: async (
      _parent: unknown,
      args: { address: string; city: string; postalCode: string; phone: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to execute checkout.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot place orders.');
      return context.services.orderPayment.createOrder(context.userId, args);
    },

    verifyPayment: async (
      _parent: unknown,
      { orderId, razorpayPaymentId, razorpaySignature }: { orderId: string; razorpayPaymentId: string; razorpaySignature: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication is required to verify payments.');
      if (context.userRole === 'ADMIN') throw new Error('Admin accounts cannot verify payments.');
      return context.services.orderPayment.verifyPayment(context.userId, {
        orderId,
        razorpayPaymentId,
        razorpaySignature,
      });
    },

    // --- Admin Book Mutations ---
    createBook: async (
      _parent: unknown,
      { input }: { input: BookCreateInput },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.book.create(input);
    },

    updateBook: async (
      _parent: unknown,
      { id, input }: { id: string; input: BookUpdateInput },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.book.update(id, input);
    },

    bulkAdjustStock: async (
      _parent: unknown,
      { bookIds, delta }: { bookIds: string[]; delta: number },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return (context.services.book as BookService).bulkAdjustStock(bookIds, delta);
    },

    deleteBook: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.book.delete(id);
    },

    // --- Address Mutations ---
    createAddress: async (
      _parent: unknown,
      { input }: { input: AddressInput },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.createAddress(context.userId, input);
    },

    updateAddress: async (
      _parent: unknown,
      { id, input }: { id: string; input: UpdateAddressInput },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.updateAddress(id, context.userId, input);
    },

    deleteAddress: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.deleteAddress(id, context.userId);
    },

    setDefaultAddress: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      return context.services.address.setDefaultAddress(context.userId, id);
    },

    // --- Admin Order Mutation ---
    updateOrderStatus: async (
      _parent: unknown,
      { id, status }: { id: string; status: OrderStatus },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.orderPayment.updateOrderStatus(id, status);
    },

    bulkUpdateOrderStatus: async (
      _parent: unknown,
      { orderIds, status }: { orderIds: string[]; status: OrderStatus },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return (context.services.orderPayment as OrderPaymentService).bulkUpdateOrderStatus(orderIds, status);
    },

    // --- Admin User Mutations ---
    updateUserRole: async (
      _parent: unknown,
      { id, role }: { id: string; role: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.auth.updateUserRole(id, role);
    },

    deleteUser: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return context.services.auth.deleteUser(id);
    },

    // --- Admin Category Mutations ---
    createCategory: async (
      _parent: unknown,
      { name, description }: { name: string; description?: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return (context.services.book as BookService).createCategory(name, description);
    },

    updateCategory: async (
      _parent: unknown,
      { id, name, description }: { id: string; name?: string; description?: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return (context.services.book as BookService).updateCategory(id, name, description);
    },

    deleteCategory: async (
      _parent: unknown,
      { id }: { id: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) throw new Error('Authentication required.');
      if (context.userRole !== 'ADMIN') throw new Error('Admin privileges required.');
      return (context.services.book as BookService).deleteCategory(id);
    },
  },
};