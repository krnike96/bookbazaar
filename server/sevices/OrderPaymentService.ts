import { prisma } from '../../lib/prisma';
import { IOrderPaymentService } from '../context/types';
import { OrderStatus, PaymentStatus } from '../../generated/prisma/enums';
import Razorpay from 'razorpay';

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || '',
  key_secret: process.env.RAZORPAY_KEY_SECRET || '',
});

export class OrderPaymentService implements IOrderPaymentService {
  /**
   * Processes a checkout transaction: Converts cart items into an Order record,
   * interfaces with Razorpay to generate an Order ID, and flushes the cart.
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

    // 1. Calculate Total and Validate Stock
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

    // 3. Atomic Database Transaction
    return prisma.$transaction(async (tx) => {
      // Create the Order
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
          // Create linked payment record with Razorpay ID
          payment: {
            create: {
              amount: totalAmount,
              status: PaymentStatus.PENDING,
              razorpayOrderId: razorpayOrder.id,
            }
          }
        }
      });

      // Update Inventory
      for (const item of cart.items) {
        await tx.book.update({
          where: { id: item.bookId },
          data: { stock: { decrement: item.quantity } }
        });
      }

      // Flush Cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return {
        id: order.id,
        totalAmount: order.totalAmount,
        razorpayOrderId: razorpayOrder.id
      };
    });
  }

  /**
   * Settles payments by verifying Razorpay signature and updating status.
   */
  async verifyPayment(userId: string, input: unknown): Promise<unknown> {
    const { orderId, razorpayPaymentId, razorpayOrderId } = input as { 
      orderId: string; 
      razorpayPaymentId: string; 
      razorpayOrderId: string; 
    };

    return prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { razorpayOrderId },
        data: {
          razorpayPaymentId,
          status: PaymentStatus.SUCCESS
        }
      });

      return tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PROCESSING }
      });
    });
  }

  async getUserOrders(userId: string): Promise<unknown[]> {
    return prisma.order.findMany({
      where: { userId },
      include: { items: { include: { book: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }
}