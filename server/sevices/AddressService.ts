// server/services/AddressService.ts
import { prisma } from '../../lib/prisma';
import { IAddressService } from '../context/types';
import { DEFAULT_COUNTRY } from '../utils/constants';

export interface AddressInput {
  label?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface UpdateAddressInput {
  label?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  isDefault?: boolean;
}

export class AddressService implements IAddressService {
  /**
   * Get all addresses for a user
   */
  async getUserAddresses(userId: string): Promise<unknown[]> {
    if (!userId) throw new Error('User ID is required.');

    return prisma.address.findMany({
      where: { userId },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  /**
   * Get a specific address by ID
   */
  async getAddressById(id: string, userId: string): Promise<unknown> {
    if (!id) throw new Error('Address ID is required.');

    const address = await prisma.address.findUnique({
      where: { id },
    });

    if (!address) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    if (address.userId !== userId) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    return address;
  }

  /**
   * Create a new address for a user
   */
  async createAddress(userId: string, input: AddressInput): Promise<unknown> {
    if (!userId) throw new Error('User ID is required.');
    if (!input.addressLine1 || !input.city || !input.state || !input.postalCode) {
      throw new Error('Address line 1, city, state, and postal code are required.');
    }

    // If this is the first address for the user, make it default automatically
    const addressCount = await prisma.address.count({ where: { userId } });
    const shouldBeDefault = addressCount === 0 || input.label?.toLowerCase() === 'default';

    const result = await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          userId,
          label: input.label,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          country: input.country || DEFAULT_COUNTRY,
          isDefault: shouldBeDefault,
        },
      });
    });
    return result;
  }

  /**
   * Update an existing address
   */
  async updateAddress(id: string, userId: string, input: UpdateAddressInput): Promise<unknown> {
    if (!id) throw new Error('Address ID is required.');

    // Verify address exists
    const existingAddress = await prisma.address.findUnique({
      where: { id },
    });

    if (!existingAddress) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    if (existingAddress.userId !== userId) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    const result = await prisma.$transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx.address.updateMany({
          where: {
            userId: existingAddress.userId,
            isDefault: true,
            NOT: { id },
          },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id },
        data: {
          label: input.label,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          country: input.country,
          isDefault: input.isDefault,
        },
      });
    });
    return result;
  }

  /**
   * Delete an address
   */
  async deleteAddress(id: string, userId: string): Promise<unknown> {
    if (!id) throw new Error('Address ID is required.');

    // Verify address exists
    const existingAddress = await prisma.address.findUnique({
      where: { id },
    });

    if (!existingAddress) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    if (existingAddress.userId !== userId) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    // If this is the default address, we need to set another address as default if available
    if (existingAddress.isDefault) {
      const nextAddress = await prisma.address.findFirst({
        where: {
          userId: existingAddress.userId,
          NOT: { id },
        },
        orderBy: { createdAt: 'asc' },
      });

      if (nextAddress) {
        await prisma.address.update({
          where: { id: nextAddress.id },
          data: { isDefault: true },
        });
      }
    }

    return prisma.address.delete({
      where: { id },
    });
  }

  /**
   * Set a specific address as the default for a user
   */
  async setDefaultAddress(userId: string, id: string): Promise<unknown> {
    if (!userId || !id) throw new Error('User ID and Address ID are required.');

    // Verify address exists and belongs to the user
    const address = await prisma.address.findUnique({
      where: { id },
    });

    if (!address) {
      throw new Error(`Address with id '${id}' not found.`);
    }

    if (address.userId !== userId) {
      throw new Error('This address does not belong to the authenticated user.');
    }

    // Unset any existing default
    await prisma.address.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });

    // Set this address as default
    return prisma.address.update({
      where: { id },
      data: { isDefault: true },
    });
  }
}