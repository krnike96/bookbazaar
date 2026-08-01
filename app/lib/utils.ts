/** Formats a numeric price as a `$XX.XX` string. */
export function formatPrice(price: number): string {
  return `$${price.toFixed(2)}`;
}

/** Formats an ISO date string as `Month Day, Year` (e.g. "January 1, 2026"). */
export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** Formats an ISO date string as `MMM D, YYYY` (e.g. "Jan 1, 2026"). */
export function formatDateShort(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface GraphQLErrorLike {
  message: string;
}

/** Safely extracts the first error message from a GraphQL errors array, if any. */
export function getGraphQLErrorMessage(errors?: GraphQLErrorLike[] | null): string | null {
  if (!errors || errors.length === 0) return null;
  return errors[0]?.message ?? null;
}
