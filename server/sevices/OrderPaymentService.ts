// server/services/OrderPaymentService.ts
import { prisma } from '../../lib/prisma';
import { IOrderPaymentService } from '../context/types';
import { OrderStatus, PaymentStatus } from '../../generated/prisma/enums';

export class OrderPaymentService implements IOrderPaymentService {
  /**
   * Processes a checkout transaction: Converts cart items into an Order record,
   * decrements warehouse inventory, and flushes the active cart session.
   */
  async createOrder(userId: string): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to execute a checkout.');

    // 1. Fetch user's cart along with line items
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: { book: true }
        }
      }
    });

    if (!cart || cart.items.length === 0) {
      throw new Error('Your shopping cart is currently empty. Cannot place an order.');
    }

    // 2. Execute an atomic database transaction block
    return prisma.$transaction(async (tx) => {
      let totalAmount = 0;

      // Validate stock levels and calculate aggregate order total cost
      for (const item of cart.items) {
        if (item.book.stock < item.quantity) {
          throw new Error(`Checkout halted. '${item.book.title}' has insufficient stock. Only ${item.book.stock} units remain.`);
        }
        totalAmount += item.book.price * item.quantity;
      }

      // Create the core Order ledger record
      const order = await tx.order.create({
        data: {
          userId,
          totalAmount,
          status: OrderStatus.PENDING,
        }
      });

      // Map cart items into permanent order rows and decrement physical book stock lines
      for (const item of cart.items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            bookId: item.bookId,
            quantity: item.quantity,
            price: item.book.price,
          }
        });

        // Decrement warehouse stock fields natively
        await tx.book.update({
          where: { id: item.bookId },
          data: {
            stock: {
              decrement: item.quantity
            }
          }
        });
      }

      // Wipe out the user's temporary cart item entities completely
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id }
      });

      // Return the completed order with fully populated relations
      return tx.order.findUnique({
        where: { id: order.id },
        include: {
          items: {
            include: { book: true }
          }
        }
      });
    });
  }

  /**
   * Settles payments by accepting Razorpay verification structural arguments.
   */
  async verifyPayment(userId: string, input: unknown): Promise<unknown> {
    if (!userId) throw new Error('Authentication is required to settle payments.');
    
    // Typecast and destructure to match your exact Razorpay database fields
    const { orderId, razorpayPaymentId, razorpayOrderId } = input as { 
      orderId: string; 
      razorpayPaymentId: string; 
      razorpayOrderId?: string; 
    };

    if (!razorpayPaymentId) throw new Error('A valid Razorpay payment identification token must be provided.');

    const order = await prisma.order.findUnique({
      where: { id: orderId }
    });

    if (!order) throw new Error('Target order record could not be located.');
    if (order.userId !== userId) throw new Error('Access denied. Order ownership verification failed.');
    
    // Checked against your exact OrderStatus.PROCESSING state rule
    if (order.status === OrderStatus.PROCESSING) {
      throw new Error('This order has already been fully paid and processed.');
    }

    return prisma.$transaction(async (tx) => {
      // Create permanent payment record mapped to your Razorpay columns
      await tx.payment.create({
        data: {
          orderId,
          amount: order.totalAmount,
          status: PaymentStatus.SUCCESS, // Schema safe enum
          razorpayPaymentId,
          razorpayOrderId,
        }
      });

      // Advance core order life-cycle status safely to PROCESSING
      return tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PROCESSING },
        include: {
          items: {
            include: { book: true }
          }
        }
      });
    });
  }

  /**
   * Retrieves a full archival list of historical orders placed by the user.
   */
  async getUserOrders(userId: string): Promise<unknown[]> {
    if (!userId) throw new Error('Authentication is required to view historical order ledgers.');

    return prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: { book: true }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
  }
}