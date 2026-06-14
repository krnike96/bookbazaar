// server/graphql/index.ts

/**
 * Core Base Type Definitions
 */
export const typeDefs = `#graphql
  type Query {
    healthCheck: String!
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
  },
};