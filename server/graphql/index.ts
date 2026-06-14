// server/graphql/index.ts
import { prisma } from '../../lib/prisma';
import { GraphQLContext } from '../context/types';
import { SignupInput, LoginInput } from '../sevices/AuthService';

/**
 * Core Base Type Definitions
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

  type Query {
    healthCheck: String!
    me: User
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
    
    /**
     * Resolves the currently authenticated session profile context.
     */
    me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      // Guard clause: if request context holds no verified user ID, return null
      if (!context.userId) {
        return null;
      }
      
      // Fetch fresh, full record details from our persistent storage layer
      return prisma.user.findUnique({
        where: { id: context.userId },
      });
    },
  },

  Mutation: {
    /**
     * Handles new user account registrations.
     */
    signup: async (
      _parent: unknown, 
      { input }: { input: SignupInput }, 
      context: GraphQLContext
    ) => {
      return context.services.auth.signup(input);
    },

    /**
     * Handles identity profile logins and issues fresh session tokens.
     */
    login: async (
      _parent: unknown, 
      { input }: { input: LoginInput }, 
      context: GraphQLContext
    ) => {
      return context.services.auth.login(input);
    },
  },
};