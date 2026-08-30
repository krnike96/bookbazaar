// app/api/graphql/route.ts
import { ApolloServer } from '@apollo/server';
import { NextRequest } from 'next/server';
import depthLimit from 'graphql-depth-limit';
import { typeDefs, resolvers } from '../../../server/graphql';
import { createContext } from '../../../server/context/context';

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function resolveAllowedOrigin(request: NextRequest): string | null {
  const origin = request.headers.get('origin');
  if (!origin) return null;
  if (origin === new URL(request.url).origin) return origin;
  if (ALLOWED_ORIGINS.includes(origin)) return origin;
  return null;
}

// Initialize the Apollo Server instance with our modular schemas
const server = new ApolloServer({
  typeDefs,
  resolvers,
  introspection: process.env.NODE_ENV !== 'production',
  validationRules: [depthLimit(10)],
  formatError: (formattedError, error) => {
    if (process.env.NODE_ENV === 'production') {
      const original = (error as { originalError?: unknown })?.originalError ?? error;
      // Errors we throw ourselves in service/resolver code use plain
      // `new Error('...')` with an intentionally user-facing message —
      // pass those through unchanged. Anything else (Prisma exceptions,
      // TypeErrors, etc.) is an unexpected internal error and gets
      // sanitized so stack traces / SQL details never reach the client.
      const isDeliberateAppError =
        original instanceof Error && original.constructor === Error;
      if (!isDeliberateAppError) {
        return { message: 'An unexpected error occurred. Please try again later.' };
      }
    }
    return formattedError;
  },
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
    const allowedOrigin = resolveAllowedOrigin(request);
    const corsHeaders: Record<string, string> = allowedOrigin
      ? {
          'Access-Control-Allow-Origin': allowedOrigin,
          'Access-Control-Allow-Credentials': 'true',
        }
      : {};

    return new Response(JSON.stringify(result.body.singleResult), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });
  }

  return new Response(
    JSON.stringify({ errors: [{ message: 'Incremental/Streaming execution formats are not supported.' }] }),
    { status: 400, headers: { 'Content-Type': 'application/json' } }
  );
}

// Support cross-origin preflight requests natively
export async function OPTIONS(request: NextRequest) {
  const allowedOrigin = resolveAllowedOrigin(request);
  const corsHeaders: Record<string, string> = allowedOrigin
    ? { 'Access-Control-Allow-Origin': allowedOrigin }
    : {};

  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    },
  });
}

export { handleGraphQLRequest as GET, handleGraphQLRequest as POST };