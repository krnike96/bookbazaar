// server/services/OrderPaymentService.ts
import { prisma } from '../../lib/prisma';
import { IOrderPaymentService } from '../context/types';
import { OrderStatus, PaymentStatus } from '../../generated/prisma/enums';
import Razorpay from 'razorpay';
import crypto from 'crypto';

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || '',
  key_secret: process.env.RAZORPAY_KEY_SECRET || '',
});

/**
 * Verifies Razorpay payment signature using HMAC SHA256.
 * Returns true if the signature matches.
 */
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
  /**
   * Phase 1: Initiate Checkout.
   * Creates a pending order and payment record, but does NOT modify stock or cart.
   * Returns the data needed for Razorpay checkout.
   */
  async createOrder(userId: string): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to execute a checkout.');

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { items: { include: { book: true } } }
    });

    if (!cart || cart.items.length === 0) {
      throw new Error('Your shopping cart is currently empty. Cannot place an order.');
    }

    // 1. Calculate Total and Validate Stock (without decrementing)
    let totalAmount = 0;
    for (const item of cart.items) {
      if (item.book.stock < item.quantity) {
        throw new Error(`Checkout halted. '${item.book.title}' has insufficient stock.`);
      }
      totalAmount += item.book.price * item.quantity;
    }

    // 2. Create Razorpay Order
    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(totalAmount * 100), // Razorpay uses paise
      currency: 'USD',
    });

    // 3. Create Order and Payment records (status PENDING) in a transaction
    const order = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          userId,
          totalAmount,
          status: OrderStatus.PENDING,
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
      return order;
    });

    // Return only what the frontend needs for Razorpay checkout
    return {
      id: order.id,
      totalAmount: order.totalAmount,
      razorpayOrderId: razorpayOrder.id
    };
  }

  /**
   * Phase 3 + 4: Verify Payment and Finalize Order.
   * Validates Razorpay signature, then atomically:
   * - Updates payment to SUCCESS
   * - Updates order to PROCESSING
   * - Decrements stock
   * - Clears the user's cart
   * All inside a single transaction for idempotency.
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

    // 1. Retrieve the order with its payment record and items
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payment: true,
        items: { include: { book: true } }
      }
    });

    if (!order) {
      throw new Error('Order not found.');
    }

    // 2. Ensure order is still pending (idempotency guard)
    if (order.status !== OrderStatus.PENDING) {
      // If already processed, return the order (or throw based on business rules)
      // We'll return the order to indicate success without re-processing.
      return order;
    }

    if (!order.payment || order.payment.status !== PaymentStatus.PENDING) {
      throw new Error('Payment has already been processed or does not exist.');
    }

    // 3. Verify Razorpay signature
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      throw new Error('Razorpay secret key is not configured.');
    }

    // The signature is over "razorpay_order_id|razorpay_payment_id"
    const isValid = verifyRazorpaySignature(
      order.payment.razorpayOrderId!,
      razorpayPaymentId,
      razorpaySignature,
      secret
    );

    if (!isValid) {
      throw new Error('Invalid payment signature.');
    }

    // 4. Finalize order: update payment, decrement stock, clear cart
    return prisma.$transaction(async (tx) => {
      // 4a. Update payment status and store payment ID
      await tx.payment.update({
        where: { id: order.payment!.id },
        data: {
          status: PaymentStatus.SUCCESS,
          razorpayPaymentId,
        }
      });

      // 4b. Update order status to PROCESSING
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PROCESSING },
        include: { items: { include: { book: true } } }
      });

      // 4c. Decrement stock for each ordered item
      for (const item of updatedOrder.items) {
        await tx.book.update({
          where: { id: item.bookId },
          data: { stock: { decrement: item.quantity } }
        });
      }

      // 4d. Clear the user's cart (delete all cart items)
      const cart = await tx.cart.findUnique({
        where: { userId },
        select: { id: true }
      });
      if (cart) {
        await tx.cartItem.deleteMany({
          where: { cartId: cart.id }
        });
      }

      return updatedOrder;
    });
  }

  async getUserOrders(userId: string): Promise<unknown[]> {
    return prisma.order.findMany({
      where: { userId },
      include: { items: { include: { book: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }

  // ---- Admin methods ----

  /**
   * Fetch all orders (admin only). Optionally filter by status.
   */
  async getAllOrders(status?: OrderStatus): Promise<unknown[]> {
    return prisma.order.findMany({
      where: status ? { status } : {},
      include: {
        user: true,
        items: { include: { book: true } },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Update the status of an order (admin only).
   */
  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<unknown> {
    if (!orderId) throw new Error('Order ID is required.');
    if (!status) throw new Error('Order status is required.');

    // Verify order exists
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) throw new Error(`Order with id '${orderId}' not found.`);

    return prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        user: true,
        items: { include: { book: true } },
        payment: true,
      },
    });
  }
}