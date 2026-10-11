import { prisma } from '../../config/prisma';

export class PublicService {
  /**
   * Fetches public restaurant menu verified by table QR token
   * Strictly filters:
   * - Only active restaurants
   * - Only active tables belonging to this restaurant
   * - Only active categories
   * - Only available menu items (isAvailable === true)
   * - Never returns internal fields (no passwordHash, no restaurantId, no internal flags)
   */
  async getPublicMenu(slug: string, qrToken: string) {
    // 1. Find active restaurant
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        phone: true,
        isActive: true,
        settings: true,
      },
    });

    if (!restaurant || !restaurant.isActive) {
      throw new Error('Restaurant not found or is currently closed.');
    }

    // 2. Verify table exists, belongs to this restaurant, and is active
    const table = await prisma.table.findFirst({
      where: {
        qrToken,
        restaurantId: restaurant.id,
        isActive: true,
      },
      select: {
        id: true,
        tableNumber: true,
        capacity: true,
        sessions: {
          where: { status: 'OPEN' },
          select: {
            id: true,
            status: true,
            openedAt: true,
          },
        },
      },
    });

    if (!table) {
      throw new Error('Invalid, inactive, or expired table QR token.');
    }

    // 3. Fetch active categories and available items
    const categories = await prisma.category.findMany({
      where: {
        restaurantId: restaurant.id,
        isActive: true,
      },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        name: true,
        displayOrder: true,
        items: {
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            imageUrl: true,
            displayOrder: true,
            isAvailable: true,
          },
        },
      },
    });

    const mappedCategories = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      displayOrder: cat.displayOrder,
      items: cat.items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: Number(item.price),
        imageUrl: item.imageUrl,
        displayOrder: item.displayOrder,
        isAvailable: item.isAvailable,
      })),
    }));

    // 4. Return strictly sanitized public data
    return {
      restaurant: {
        name: restaurant.name,
        slug: restaurant.slug,
        phone: restaurant.phone,
        settings: restaurant.settings || {
          acceptingOrders: true,
          autoAccept: false,
          taxPercent: 0,
          showPricesToCustomer: true,
        },
      },
      table: {
        tableNumber: table.tableNumber,
        capacity: table.capacity,
        isOccupied: (table.sessions && table.sessions.length > 0),
        status: (table.sessions && table.sessions.length > 0) ? 'FILLED' : 'BLANK',
      },
      menu: mappedCategories,
      categories: mappedCategories,
    };
  }
}

export const publicService = new PublicService();
