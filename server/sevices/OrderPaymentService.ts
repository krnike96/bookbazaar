// server/services/OrderPaymentService.ts
import { prisma } from '../../lib/prisma';
import { IOrderPaymentService } from '../context/types';
import { OrderStatus, PaymentStatus } from '../../generated/prisma/enums';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import { Prisma } from '../../generated/prisma/client';

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || '',
  key_secret: process.env.RAZORPAY_KEY_SECRET || '',
});

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const body = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');
  return expectedSignature === signature;
}

export class OrderPaymentService implements IOrderPaymentService {
  private async recordStatusHistory(
    tx: Prisma.TransactionClient | typeof prisma,
    orderId: string,
    status: OrderStatus,
    note: string
  ): Promise<void> {
    await tx.orderStatusHistory.create({
      data: { orderId, status, note },
    });
  }

  /**
   * Phase 1: Initiate Checkout.
   */
  async createOrder(
    userId: string,
    checkoutData: { address: string; city: string; postalCode: string; phone: string }
  ): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to execute a checkout.');

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { items: { include: { book: true } } }
    });

    if (!cart || cart.items.length === 0) {
      throw new Error('Your shopping cart is currently empty. Cannot place an order.');
    }

    let totalAmount = 0;
    for (const item of cart.items) {
      if (item.book.stock < item.quantity) {
        throw new Error(`Checkout halted. '${item.book.title}' has insufficient stock.`);
      }
      totalAmount += item.book.price * item.quantity;
    }

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(totalAmount * 100),
      currency: 'USD',
    });

    const order = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          userId,
          totalAmount,
          status: OrderStatus.PENDING,
          shippingAddressLine1: checkoutData.address,
          shippingCity: checkoutData.city,
          shippingPostalCode: checkoutData.postalCode,
          contactPhone: checkoutData.phone,
          items: {
            create: cart.items.map(item => ({
              bookId: item.bookId,
              quantity: item.quantity,
              price: item.book.price,
            }))
          },
          payment: {
            create: {
              amount: totalAmount,
              status: PaymentStatus.PENDING,
              razorpayOrderId: razorpayOrder.id,
            }
          }
        }
      });
      await this.recordStatusHistory(tx, order.id, OrderStatus.PENDING, 'Order placed');
      return order;
    });

    return {
      id: order.id,
      totalAmount: order.totalAmount,
      razorpayOrderId: razorpayOrder.id
    };
  }

  /**
   * Phase 3 + 4: Verify Payment and Finalize Order.
   */
  async verifyPayment(userId: string, input: unknown): Promise<unknown> {
    const {
      orderId,
      razorpayPaymentId,
      razorpaySignature,
    } = input as {
      orderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    };

    if (!orderId || !razorpayPaymentId || !razorpaySignature) {
      throw new Error('Missing required payment verification parameters.');
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payment: true,
        items: { include: { book: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      }
    });

    if (!order) {
      throw new Error('Order not found.');
    }

    if (order.userId !== userId) {
      throw new Error('Order not found.');
    }

    if (order.status !== OrderStatus.PENDING) {
      return order;
    }

    if (!order.payment || order.payment.status !== PaymentStatus.PENDING) {
      throw new Error('Payment has already been processed or does not exist.');
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      throw new Error('Razorpay secret key is not configured.');
    }

    const isValid = verifyRazorpaySignature(
      order.payment.razorpayOrderId!,
      razorpayPaymentId,
      razorpaySignature,
      secret
    );

    if (!isValid) {
      throw new Error('Invalid payment signature.');
    }

    try {
      return await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: order.payment!.id },
          data: {
            status: PaymentStatus.SUCCESS,
            razorpayPaymentId,
          }
        });

        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: { status: OrderStatus.PROCESSING },
          include: {
            items: { include: { book: true } },
            statusHistory: { orderBy: { createdAt: 'asc' } },
          }
        });

        await this.recordStatusHistory(tx, orderId, OrderStatus.PROCESSING, 'Payment verified');

        for (const item of updatedOrder.items) {
          const result = await tx.book.updateMany({
            where: { id: item.bookId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } }
          });
          if (result.count === 0) {
            throw new Error(`STOCK_CONFLICT:${item.bookId}:${item.book.title}`);
          }
        }

        const orderedBookIds = updatedOrder.items.map(item => item.bookId);
        const cart = await tx.cart.findUnique({
          where: { userId },
          select: { id: true }
        });
        if (cart) {
          await tx.cartItem.deleteMany({
            where: { cartId: cart.id, bookId: { in: orderedBookIds } }
          });
        }

        return updatedOrder;
      });
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('STOCK_CONFLICT:')) {
        const [, bookId, bookTitle] = err.message.split(':');
        await prisma.order.update({
          where: { id: orderId },
          data: { status: OrderStatus.CANCELLED },
        });
        await prisma.orderStatusHistory.create({
          data: {
            orderId,
            status: OrderStatus.CANCELLED,
            note: 'Order cancelled: item sold out during checkout, payment requires manual refund',
          },
        });
        await prisma.payment.update({
          where: { id: order.payment!.id },
          data: { status: PaymentStatus.FAILED, razorpayPaymentId },
        });
        console.error(
          `[MANUAL REFUND REQUIRED] Order ${orderId} — payment ${razorpayPaymentId} ` +
          `was captured but stock ran out for "${bookTitle}" (book ${bookId}). ` +
          `This order has been marked CANCELLED. Refund the customer via the ` +
          `Razorpay dashboard.`
        );
        throw new Error(
          'Your order could not be completed because an item sold out during ' +
          'checkout. Your payment will be refunded — please contact support ' +
          `and reference order ${orderId}.`
        );
      }
      throw err;
    }
  }

  async getUserOrders(userId: string): Promise<unknown[]> {
    return prisma.order.findMany({
      where: { userId },
      include: {
        items: { include: { book: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  // ---- Admin methods ----

  async getAllOrders(status?: OrderStatus): Promise<unknown[]> {
    return prisma.order.findMany({
      where: status ? { status } : {},
      include: {
        user: true,
        items: { include: { book: true } },
        payment: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Paginated admin orders query with total count.
   */
  async getAllOrdersAdmin(
    status?: OrderStatus,
    skip?: number,
    take?: number,
    sortField?: string,
    sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC',
    search?: string
  ): Promise<{ items: unknown[]; total: number }> {
    const where: Prisma.OrderWhereInput = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { id: { contains: search, mode: 'insensitive' } },
              { user: { name: { contains: search, mode: 'insensitive' } } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    // Build orderBy – convert sortOrder to lowercase if uppercase
    let orderBy: Prisma.OrderOrderByWithRelationInput = { createdAt: 'desc' };
    if (sortField) {
      const allowedFields = ['totalAmount', 'status', 'createdAt', 'userId'];
      if (allowedFields.includes(sortField)) {
        const orderDir = sortOrder ? sortOrder.toLowerCase() : 'desc';
        orderBy = { [sortField]: orderDir } as Prisma.OrderOrderByWithRelationInput;
      }
    }

    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: {
          user: true,
          items: { include: { book: true } },
          payment: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
        orderBy,
        skip: skip || 0,
        take: Math.min(Math.max(take || 10, 1), 100),
      }),
      prisma.order.count({ where }),
    ]);

    return { items, total };
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<unknown> {
    if (!orderId) throw new Error('Order ID is required.');
    if (!status) throw new Error('Order status is required.');

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new Error(`Order with id '${orderId}' not found.`);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status },
        include: {
          user: true,
          items: { include: { book: true } },
          payment: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (order.status !== status) {
        await this.recordStatusHistory(tx, orderId, status, `Status updated to ${status} by admin`);
      }
      return updated;
    });
  }

  async bulkUpdateOrderStatus(orderIds: string[], status: OrderStatus): Promise<unknown[]> {
    if (!orderIds || orderIds.length === 0) throw new Error('Order IDs are required.');
    if (!status) throw new Error('Order status is required.');

    const beforeOrders = await prisma.order.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, status: true },
    });

    await prisma.order.updateMany({
      where: { id: { in: orderIds } },
      data: { status },
    });

    const changedIds = beforeOrders
      .filter((o) => o.status !== status)
      .map((o) => o.id);

    if (changedIds.length > 0) {
      await prisma.orderStatusHistory.createMany({
        data: changedIds.map((orderId) => ({
          orderId,
          status,
          note: `Status updated to ${status} via bulk admin action`,
        })),
      });
    }

    return prisma.order.findMany({
      where: { id: { in: orderIds } },
      include: {
        user: true,
        items: { include: { book: true } },
        payment: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  async getDashboardStats(): Promise<{ totalUsers: number; totalOrders: number; totalBooks: number; totalRevenue: number }> {
    const [totalUsers, totalOrders, totalBooks, revenueResult] = await prisma.$transaction([
      prisma.user.count(),
      prisma.order.count(),
      prisma.book.count(),
      prisma.order.aggregate({
        where: {
          status: {
            in: [OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED],
          },
        },
        _sum: {
          totalAmount: true,
        },
      }),
    ]);

    return {
      totalUsers,
      totalOrders,
      totalBooks,
      totalRevenue: revenueResult._sum.totalAmount || 0,
    };
  }
}