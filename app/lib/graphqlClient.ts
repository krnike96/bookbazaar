import { BOOKBAZAAR_TOKEN_KEY } from './constants';

/**
 * Lightweight, token-aware GraphQL Network Client
 */
export async function fetchGraphQL<T = unknown>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<{ data?: T; errors?: Array<{ message: string }> }> {
  
  let token: string | null = null;
  // Safely grab the session key from Client context
  if (typeof window !== 'undefined') {
    token = localStorage.getItem(BOOKBAZAAR_TOKEN_KEY);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP network error status: ${res.status}`);
    }

    const json = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
    return json;
  } catch (err: unknown) {
    const message = err instanceof Error ?
      err.message : 'Unknown network error connection breakdown.';
    return {
      errors: [{ message }],
    };
  }
}