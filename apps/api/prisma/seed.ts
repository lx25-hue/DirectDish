import crypto from 'crypto';
import { PrismaClient, Role, OrderStatus, SessionStatus } from '@prisma/client';
import { hashPassword } from '../src/utils/crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting TablePay database seeding...');

  // 1. Upsert Demo Restaurant with new settings
  const restaurantSettings = {
    acceptingOrders: true,
    autoAccept: false,
    taxPercent: 5,
    showPricesToCustomer: true,
  };

  const restaurant = await prisma.restaurant.upsert({
    where: { slug: 'demo-bistro' },
    update: {
      name: 'Demo Bistro',
      phone: '+919876543210',
      isActive: true,
      settings: restaurantSettings,
    },
    create: {
      name: 'Demo Bistro',
      slug: 'demo-bistro',
      phone: '+919876543210',
      isActive: true,
      settings: restaurantSettings,
    },
  });

  console.log(`✅ Restaurant: ${restaurant.name} (${restaurant.slug})`);

  // 2. Upsert Staff Users (Admin/Manager, Kitchen, Waiter)
  const defaultPasswordHash = await hashPassword('Password123!');

  const manager = await prisma.user.upsert({
    where: {
      restaurantId_phone: {
        restaurantId: restaurant.id,
        phone: '9876543210',
      },
    },
    update: { passwordHash: defaultPasswordHash, name: 'Alice Manager', role: Role.MANAGER },
    create: {
      restaurantId: restaurant.id,
      phone: '9876543210',
      passwordHash: defaultPasswordHash,
      name: 'Alice Manager',
      role: Role.MANAGER,
    },
  });

  const kitchen = await prisma.user.upsert({
    where: {
      restaurantId_phone: {
        restaurantId: restaurant.id,
        phone: '9876543211',
      },
    },
    update: { passwordHash: defaultPasswordHash, name: 'Bob Chef', role: Role.KITCHEN },
    create: {
      restaurantId: restaurant.id,
      phone: '9876543211',
      passwordHash: defaultPasswordHash,
      name: 'Bob Chef',
      role: Role.KITCHEN,
    },
  });

  console.log(`✅ Users created: ${manager.name} (${manager.role}), ${kitchen.name} (${kitchen.role})`);

  // 3. Upsert Categories
  const categoriesData = [
    { name: 'Starters', displayOrder: 1 },
    { name: 'Main Course', displayOrder: 2 },
    { name: 'Beverages', displayOrder: 3 },
    { name: 'Desserts', displayOrder: 4 },
  ];

  const categories = [];
  for (const cat of categoriesData) {
    const createdCat = await prisma.category.upsert({
      where: {
        restaurantId_name: {
          restaurantId: restaurant.id,
          name: cat.name,
        },
      },
      update: { displayOrder: cat.displayOrder },
      create: {
        restaurantId: restaurant.id,
        name: cat.name,
        displayOrder: cat.displayOrder,
      },
    });
    categories.push(createdCat);
  }
  console.log(`✅ Categories: ${categories.map((c) => c.name).join(', ')}`);

  // 4. Create Menu Items with prices in integer paise
  const startersCat = categories.find((c) => c.name === 'Starters')!;
  const mainsCat = categories.find((c) => c.name === 'Main Course')!;
  const drinksCat = categories.find((c) => c.name === 'Beverages')!;
  const dessertsCat = categories.find((c) => c.name === 'Desserts')!;

  const menuItemsData = [
    {
      categoryId: startersCat.id,
      name: 'Garlic Herb Bread',
      description: 'Toasted baguette slices infused with rosemary garlic butter',
      price: 18000, // ₹180.00
      displayOrder: 1,
      isAvailable: true,
    },
    {
      categoryId: startersCat.id,
      name: 'Crispy Corn Pepper',
      description: 'Golden sweet corn wok-tossed with cracked pepper and scallions',
      price: 22000, // ₹220.00
      displayOrder: 2,
      isAvailable: true,
    },
    {
      categoryId: mainsCat.id,
      name: 'Truffle Mushroom Risotto',
      description: 'Slow-cooked arborio rice with wild shiitake and truffle essence',
      price: 48000, // ₹480.00
      displayOrder: 1,
      isAvailable: true,
    },
    {
      categoryId: mainsCat.id,
      name: 'Woodfired Paneer Pizza',
      description: 'Hand-stretched sourdough pizza with smoked paneer and fresh basil',
      price: 52000, // ₹520.00
      displayOrder: 2,
      isAvailable: true,
    },
    {
      categoryId: drinksCat.id,
      name: 'Cold Pressed Orange Mint',
      description: 'Freshly extracted Valencia oranges with garden mint',
      price: 18000, // ₹180.00
      displayOrder: 1,
      isAvailable: true,
    },
    {
      categoryId: dessertsCat.id,
      name: 'Dark Chocolate Fondant',
      description: 'Warm molten chocolate cake with Madagascar vanilla bean gelato',
      price: 26000, // ₹260.00
      displayOrder: 1,
      isAvailable: true,
    },
  ];

  for (const item of menuItemsData) {
    const existing = await prisma.menuItem.findFirst({
      where: { restaurantId: restaurant.id, name: item.name },
    });
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          ...item,
        },
      });
    }
  }
  console.log('✅ Menu Items seeded with prices in integer paise.');

  // 5. Upsert Tables with unique 22+ char base64url qrToken
  const tables = [];
  for (let i = 1; i <= 4; i++) {
    const tableNumber = `${i}`;
    let table = await prisma.table.findFirst({
      where: { restaurantId: restaurant.id, tableNumber },
    });

    if (!table) {
      const qrToken = crypto.randomBytes(16).toString('base64url');
      table = await prisma.table.create({
        data: {
          restaurantId: restaurant.id,
          tableNumber,
          capacity: i % 2 === 0 ? 4 : 2,
          qrToken,
          isActive: true,
        },
      });
    }
    tables.push(table);
  }
  console.log(`✅ Tables: Table ${tables.map((t) => t.tableNumber).join(', Table ')}`);

  // 6. Create or Get TableSession for Table 1 (status: OPEN)
  const table1 = tables[0];
  let session = await prisma.tableSession.findFirst({
    where: {
      tableId: table1.id,
      status: SessionStatus.OPEN,
    },
  });

  if (!session) {
    session = await prisma.tableSession.create({
      data: {
        restaurantId: restaurant.id,
        tableId: table1.id,
        status: SessionStatus.OPEN,
      },
    });
  }
  console.log(`✅ TableSession: Table 1 open session (ID: ${session.id})`);

  // 7. Create Demo Order within this session (Operational estimates, NO payments)
  const sampleItem1 = await prisma.menuItem.findFirst({
    where: { restaurantId: restaurant.id, name: 'Garlic Herb Bread' },
  });
  const sampleItem2 = await prisma.menuItem.findFirst({
    where: { restaurantId: restaurant.id, name: 'Woodfired Paneer Pizza' },
  });

  const existingOrder = await prisma.order.findFirst({
    where: { sessionId: session.id },
  });

  if (!existingOrder && sampleItem1 && sampleItem2) {
    const subtotal = sampleItem1.price + sampleItem2.price; // 18000 + 52000 = 70000 paise (₹700)
    const tax = Math.round(subtotal * 0.05); // 5% tax = 3500 paise (₹35)
    const total = subtotal + tax; // 73500 paise (₹735)

    const orderAccessToken = crypto.randomBytes(18).toString('base64url'); // 24+ chars

    const order = await prisma.order.create({
      data: {
        restaurantId: restaurant.id,
        tableId: table1.id,
        sessionId: session.id,
        status: OrderStatus.ACCEPTED,
        accessToken: orderAccessToken,
        idempotencyKey: `seed-order-${Date.now()}`,
        subtotal,
        tax,
        total,
        notes: 'Extra crispy crust please',
        items: {
          create: [
            {
              menuItemId: sampleItem1.id,
              name: sampleItem1.name,
              price: sampleItem1.price,
              quantity: 1,
            },
            {
              menuItemId: sampleItem2.id,
              name: sampleItem2.name,
              price: sampleItem2.price,
              quantity: 1,
            },
          ],
        },
        statusLogs: {
          createMany: {
            data: [
              {
                fromStatus: null,
                toStatus: OrderStatus.NEW,
                changedBy: 'CUSTOMER',
                reason: 'Order placed via QR code',
              },
              {
                fromStatus: OrderStatus.NEW,
                toStatus: OrderStatus.ACCEPTED,
                changedBy: manager.id,
                reason: 'Accepted by kitchen manager',
              },
            ],
          },
        },
      },
    });

    console.log(`✅ Demo Order: #${order.id.slice(0, 8)} (Total: ₹${(total / 100).toFixed(2)}, Status: ${order.status})`);
  }

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
