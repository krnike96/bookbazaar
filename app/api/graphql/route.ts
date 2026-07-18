// app/api/graphql/route.ts
import { ApolloServer } from '@apollo/server';
import { NextRequest } from 'next/server';
import { typeDefs, resolvers } from '../../../server/graphql';
import { createContext } from '../../../server/context/context';

// Initialize the Apollo Server instance with our modular schemas
const server = new ApolloServer({
  typeDefs,
  resolvers,
});

let serverStartPromise: Promise<void> | null = null;

async function ensureServerStarted() {
  if (!serverStartPromise) {
    serverStartPromise = server.start().catch((error) => {
      serverStartPromise = null;
      throw error;
    });
  }

  await serverStartPromise;
}

/**
 * Global Handler for incoming GraphQL Network Operations
 */
async function handleGraphQLRequest(request: NextRequest) {
  await ensureServerStarted();

  let body;
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {
      body = {};
    }
  } else {
    // Basic fallback for GET requests (like testing parameters or simple heartbeats)
    const { searchParams } = new URL(request.url);
    body = {
      query: searchParams.get('query'),
      variables: searchParams.get('variables') ? JSON.parse(searchParams.get('variables')!) : undefined,
      operationName: searchParams.get('operationName'),
    };
  }

  // Build our global Dependency Injection Container via the Context Factory
  const contextValue = await createContext(request);

  // Execute the GraphQL operation over the abstract engine
  const result = await server.executeOperation(
    {
      query: body.query,
      variables: body.variables,
      operationName: body.operationName,
    },
    {
      contextValue,
    }
  );

  // Handle standard single-execution responses (Queries and Mutations)
  if (result.body.kind === 'single') {
    return new Response(JSON.stringify(result.body.singleResult), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': 'true',
      },
    });
  }

  return new Response(
    JSON.stringify({ errors: [{ message: 'Incremental/Streaming execution formats are not supported.' }] }),
    { status: 400, headers: { 'Content-Type': 'application/json' } }
  );
}

// Support cross-origin preflight requests natively
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    },
  });
}

export { handleGraphQLRequest as GET, handleGraphQLRequest as POST };