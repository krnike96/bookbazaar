import React from 'react';

// --- Shared Order types ---
// Import these from here instead of redefining them locally in profile/page.tsx.
export interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  book: {
    id: string;
    title: string;
    author: string;
  };
}

export interface OrderStatusHistoryEntry {
  id: string;
  status: Order['status'];
  note: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  totalAmount: number;
  status: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  createdAt: string;
  items: OrderItem[];
  statusHistory: OrderStatusHistoryEntry[];
}

export const statusColorMap: Record<Order['status'], string> = {
  PENDING: 'text-text-muted',
  PROCESSING: 'text-accent-cta',
  SHIPPED: 'text-accent-cta',
  DELIVERED: 'text-green-700',
  CANCELLED: 'text-red-600',
};

interface OrderCardProps {
  order: Order;
}

export default function OrderCard({ order }: OrderCardProps) {
  return (
    <div className="border border-border-subtle bg-bg-main p-4 md:p-6 space-y-4">
      {/* Order header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[0.75rem] text-text-muted">
              order #{order.id.slice(0, 8)}
            </span>
            <span
              className={`font-mono text-[0.7rem] uppercase tracking-wider px-2 py-0.5 border ${statusColorMap[order.status]}`}
            >
              {order.status.toLowerCase()}
            </span>
          </div>
          <time
            dateTime={order.createdAt}
            className="font-mono text-[0.75rem] text-text-muted block"
          >
            {new Date(order.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </time>
        </div>
        <div className="text-right">
          <span className="font-mono text-[1.1rem] font-medium text-text-primary">
            ${order.totalAmount.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Items list */}
      <div className="space-y-2">
        {order.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between text-[0.85rem] border-b border-dashed border-border-subtle pb-2 last:border-0"
          >
            <div className="flex-1 min-w-0">
              <p className="font-serif font-medium text-text-primary truncate">
                {item.book.title}
              </p>
              <p className="font-mono text-[0.7rem] text-text-muted">
                by {item.book.author.toLowerCase()} · qty: {item.quantity}
              </p>
            </div>
            <span className="font-mono text-text-primary whitespace-nowrap ml-4">
              ${(item.price * item.quantity).toFixed(2)}
            </span>
          </div>
        ))}
      </div>

      {/* Order History */}
      {order.statusHistory && order.statusHistory.length > 0 && (
        <div className="pt-3 border-t border-border-subtle space-y-2">
          <p className="font-mono text-[0.7rem] text-text-muted uppercase tracking-wider">
            order history
          </p>
          <div className="space-y-1.5">
            {order.statusHistory.map((entry) => (
              <div key={entry.id} className="flex items-baseline gap-3 text-[0.8rem]">
                <span className={`font-mono text-[0.7rem] uppercase tracking-wider ${statusColorMap[entry.status]}`}>
                  {entry.status.toLowerCase()}
                </span>
                <span className="text-text-primary flex-1">
                  {entry.note}
                </span>
                <time
                  dateTime={entry.createdAt}
                  className="font-mono text-[0.65rem] text-text-muted whitespace-nowrap"
                >
                  {new Date(entry.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </time>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Total */}
      <div className="pt-2 border-t border-border-subtle text-right">
        <span className="font-mono text-[0.75rem] text-text-muted">
          total: ${order.totalAmount.toFixed(2)}
        </span>
      </div>
    </div>
  );
}
