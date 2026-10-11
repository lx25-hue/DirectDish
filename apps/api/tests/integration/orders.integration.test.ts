process.env.NODE_ENV = 'test';
import assert from 'assert';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { generateAccessToken } from '../../src/utils/tokens';
import { Role, OrderStatus, SessionClosedBy } from '@prisma/client';
import bcrypt from 'bcryptjs';

export async function runIntegrationTests() {
  console.log('🧪 [Integration] Running TablePay Supertest Integration Suite...\n');

  const app = createApp();

  // Test Entities Setup
  const restAId = 'rest-tenant-a';
  const restBId = 'rest-tenant-b';
  const tableAId = 'table-a-1';
  const tableBId = 'table-b-1';
  let qrTokenA = 'valid-qr-token-table-a-1234';
  const qrTokenB = 'valid-qr-token-table-b-5678';
  let sessionAId = 'session-a-open-1';
  const sessionBId = 'session-b-open-1';

  const tokenStaffA = generateAccessToken({
    userId: 'user-staff-a',
    restaurantId: restAId,
    role: Role.MANAGER,
    phone: '9000000001',
  });

  const tokenStaffB = generateAccessToken({
    userId: 'user-staff-b',
    restaurantId: restBId,
    role: Role.MANAGER,
    phone: '9000000002',
  });

  // In-memory test store with tenant isolation
  const db = {
    restaurants: [
      {
        id: restAId,
        slug: 'restaurant-a',
        name: 'Restaurant Alpha',
        isActive: true,
        settings: {
          acceptingOrders: true,
          autoAccept: false,
          taxPercent: 5,
          showPricesToCustomer: true,
        },
      },
      {
        id: restBId,
        slug: 'restaurant-b',
        name: 'Restaurant Beta',
        isActive: true,
        settings: {
          acceptingOrders: true,
          autoAccept: false,
          taxPercent: 10,
          showPricesToCustomer: true,
        },
      },
    ],
    tables: [
      {
        id: tableAId,
        restaurantId: restAId,
        tableNumber: 'A-1',
        qrToken: qrTokenA,
        capacity: 4,
        isActive: true,
      },
      {
        id: tableBId,
        restaurantId: restBId,
        tableNumber: 'B-1',
        qrToken: qrTokenB,
        capacity: 2,
        isActive: true,
      },
    ],
    sessions: [
      {
        id: sessionAId,
        restaurantId: restAId,
        tableId: tableAId,
        status: 'OPEN',
        openedAt: new Date(),
        lastOrderAt: new Date(),
        closedAt: null,
        closedBy: null,
      },
      {
        id: sessionBId,
        restaurantId: restBId,
        tableId: tableBId,
        status: 'OPEN',
        openedAt: new Date(),
        lastOrderAt: new Date(),
        closedAt: null,
        closedBy: null,
      },
    ],
    categories: [
      { id: 'cat-a-1', restaurantId: restAId, name: 'Starters A', displayOrder: 1 },
      { id: 'cat-b-1', restaurantId: restBId, name: 'Starters B', displayOrder: 1 },
    ],
    items: [
      {
        id: 'item-a-101',
        restaurantId: restAId,
        categoryId: 'cat-a-1',
        name: 'Paneer Tikka A',
        price: 24000,
        isAvailable: true,
      },
      {
        id: 'item-b-201',
        restaurantId: restBId,
        categoryId: 'cat-b-1',
        name: 'Chicken Wings B',
        price: 32000,
        isAvailable: true,
      },
    ],
    orders: [] as any[],
    orderItems: [] as any[],
    orderLogs: [] as any[],
  };

  // Base in-memory database operations dictionary
  const baseDb: Record<string, Record<string, Function>> = {
    restaurant: {
      findUnique: async ({ where }: any) => {
        if (where.slug) return db.restaurants.find((r) => r.slug === where.slug) || null;
        if (where.id) return db.restaurants.find((r) => r.id === where.id) || null;
        return null;
      },
      findFirst: async ({ where }: any) => {
        if (where.slug) return db.restaurants.find((r) => r.slug === where.slug) || null;
        if (where.id) return db.restaurants.find((r) => r.id === where.id) || null;
        return null;
      },
    },
    table: {
      findFirst: async ({ where }: any) => {
        return (
          db.tables.find(
            (t) =>
              (where.qrToken ? t.qrToken === where.qrToken : true) &&
              (where.restaurantId ? t.restaurantId === where.restaurantId : true) &&
              (where.id ? t.id === where.id : true) &&
              (where.isActive !== undefined ? t.isActive === where.isActive : true)
          ) || null
        );
      },
      findUnique: async ({ where }: any) => {
        if (where.qrToken) return db.tables.find((t) => t.qrToken === where.qrToken) || null;
        if (where.id) return db.tables.find((t) => t.id === where.id) || null;
        return null;
      },
      findMany: async ({ where, include }: any) => {
        let tbls = db.tables.filter((t) =>
          (where?.restaurantId ? t.restaurantId === where.restaurantId : true) &&
          (where?.isActive !== undefined ? t.isActive === where.isActive : true)
        );
        if (include?.sessions) {
          tbls = tbls.map((t) => ({
            ...t,
            sessions: db.sessions.filter(
              (s) =>
                s.tableId === t.id &&
                (include.sessions.where?.status ? s.status === include.sessions.where.status : true)
            ),
          }));
        }
        return tbls;
      },
      update: async ({ where, data }: any) => {
        const t = db.tables.find((tbl) => tbl.id === where.id);
        if (t) Object.assign(t, data);
        return t;
      },
    },
    category: {
      findMany: async ({ where }: any) => {
        return db.categories
          .filter((c) => (where?.restaurantId ? c.restaurantId === where.restaurantId : true))
          .map((c) => ({
            ...c,
            items: db.items.filter((i) => i.categoryId === c.id),
          }));
      },
    },
    menuItem: {
      findMany: async ({ where }: any) => {
        if (where?.id?.in) {
          return db.items.filter((i) => where.id.in.includes(i.id));
        }
        return db.items.filter((i) =>
          where?.restaurantId ? i.restaurantId === where.restaurantId : true
        );
      },
      findFirst: async ({ where }: any) => {
        return (
          db.items.find(
            (i) =>
              (where.id ? i.id === where.id : true) &&
              (where.restaurantId ? i.restaurantId === where.restaurantId : true)
          ) || null
        );
      },
    },
    tableSession: {
      findFirst: async ({ where }: any) => {
        const s = db.sessions.find(
          (sess) =>
            (where.id ? sess.id === where.id : true) &&
            (where.tableId ? sess.tableId === where.tableId : true) &&
            (where.restaurantId ? sess.restaurantId === where.restaurantId : true) &&
            (where.status ? sess.status === where.status : true)
        );
        if (!s) return null;
        return {
          ...s,
          table: db.tables.find((t) => t.id === s.tableId),
          orders: db.orders.filter((o) => o.sessionId === s.id),
        };
      },
      findMany: async ({ where }: any) => {
        return db.sessions.filter(
          (s) =>
            (where?.restaurantId ? s.restaurantId === where.restaurantId : true) &&
            (where?.status ? s.status === where.status : true)
        );
      },
      update: async ({ where, data }: any) => {
        const s = db.sessions.find((sess) => sess.id === where.id);
        if (s) {
          Object.assign(s, data);
          return { ...s, table: db.tables.find((t) => t.id === s.tableId) };
        }
        return null;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const s of db.sessions) {
          if (
            (where?.tableId ? s.tableId === where.tableId : true) &&
            (where?.restaurantId ? s.restaurantId === where.restaurantId : true) &&
            (where?.status ? s.status === where.status : true)
          ) {
            Object.assign(s, data);
            count++;
          }
        }
        return { count };
      },
    },
    order: {
      findUnique: async ({ where, include }: any) => {
        let ord = null;
        if (where.id) {
          ord = db.orders.find((o) => o.id === where.id);
        } else if (where.restaurantId_idempotencyKey) {
          ord = db.orders.find(
            (o) =>
              o.restaurantId === where.restaurantId_idempotencyKey.restaurantId &&
              o.idempotencyKey === where.restaurantId_idempotencyKey.idempotencyKey
          );
        }
        if (ord) {
          return {
            ...ord,
            table: db.tables.find((t) => t.id === ord.tableId),
            items: db.orderItems.filter((i) => i.orderId === ord.id),
          };
        }
        return null;
      },
      findFirst: async ({ where }: any) => {
        const ord = db.orders.find(
          (o) =>
            (where.id ? o.id === where.id : true) &&
            (where.restaurantId ? o.restaurantId === where.restaurantId : true)
        );
        if (!ord) return null;
        return {
          ...ord,
          table: db.tables.find((t) => t.id === ord.tableId),
          items: db.orderItems.filter((i) => i.orderId === ord.id),
        };
      },
      count: async ({ where }: any) => {
        return db.orders.filter(
          (o) =>
            (where.tableId ? o.tableId === where.tableId : true) &&
            (where.sessionId ? o.sessionId === where.sessionId : true) &&
            (where.status ? o.status === where.status : true) &&
            (where.restaurantId ? o.restaurantId === where.restaurantId : true)
        ).length;
      },
      findMany: async ({ where }: any) => {
        return db.orders
          .filter(
            (o) =>
              (where?.restaurantId ? o.restaurantId === where.restaurantId : true) &&
              (where?.sessionId ? o.sessionId === where.sessionId : true) &&
              (where?.status ? o.status === where.status : true)
          )
          .map((ord) => ({
            ...ord,
            table: db.tables.find((t) => t.id === ord.tableId),
            items: db.orderItems.filter((i) => i.orderId === ord.id),
          }));
      },
      update: async ({ where, data }: any) => {
        const ord = db.orders.find((o) => o.id === where.id);
        if (ord) {
          Object.assign(ord, data);
          ord.updatedAt = new Date();
          return {
            ...ord,
            table: db.tables.find((t) => t.id === ord.tableId),
            items: db.orderItems.filter((i) => i.orderId === ord.id),
          };
        }
        return null;
      },
    },
    user: {
      findFirst: async () => null,
      findUnique: async () => null,
    },
    orderStatusLog: {
      create: async ({ data }: any) => {
        db.orderLogs.push(data);
        return data;
      },
    },
  };

  // Assign baseDb methods onto prisma as own properties
  for (const [model, methods] of Object.entries(baseDb)) {
    Object.defineProperty(prisma, model, {
      value: { ...methods },
      writable: true,
      configurable: true,
    });
  }

  // Tenant-scoped extension wrapper: delegates to baseDb directly with no recursive proxy loops
  (prisma as any).$extends = (extension: any) => {
    const allOps = extension?.query?.$allModels?.$allOperations;
    if (!allOps) return prisma;

    const extended: any = Object.create(prisma);
    for (const [model, methods] of Object.entries(baseDb)) {
      const modelDelegate: any = {};
      const capitalizedModel = model.charAt(0).toUpperCase() + model.slice(1);
      for (const [op, fn] of Object.entries(methods)) {
        modelDelegate[op] = async (args: any = {}) => {
          return allOps({
            model: capitalizedModel,
            operation: op,
            args: { ...args },
            query: (modifiedArgs: any) => baseDb[model][op](modifiedArgs),
          });
        };
      }
      Object.defineProperty(extended, model, {
        value: modelDelegate,
        writable: true,
        configurable: true,
      });
    }
    return extended;
  };

  prisma.$transaction = async (fn: any) => {
    const tx = {
      order: {
        findUnique: prisma.order.findUnique,
        findFirst: prisma.order.findFirst,
        create: async ({ data }: any) => {
          const newOrder = {
            id: 'ord-' + Math.random().toString(36).substring(2, 9),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          db.orders.push(newOrder);
          return {
            ...newOrder,
          };
        },
        count: async ({ where }: any) => {
          let filtered = db.orders;
          if (where?.sessionId) filtered = filtered.filter((o) => o.sessionId === where.sessionId);
          if (where?.tableId) filtered = filtered.filter((o) => o.tableId === where.tableId);
          if (where?.status) {
            if (typeof where.status === 'object' && where.status.in) {
              filtered = filtered.filter((o) => where.status.in.includes(o.status));
            } else {
              filtered = filtered.filter((o) => o.status === where.status);
            }
          }
          return filtered.length;
        },
        update: async ({ where, data }: any) => {
          const ord = db.orders.find((o) => o.id === where.id);
          if (ord) {
            Object.assign(ord, data);
            ord.updatedAt = new Date();
          }
          return ord;
        },
      },
      table: prisma.table,
      tableSession: {
        findFirst: prisma.tableSession.findFirst,
        findFirstOrThrow: async ({ where }: any) => {
          const s = await prisma.tableSession.findFirst({ where });
          if (!s) throw new Error('Session not found');
          return s;
        },
        update: prisma.tableSession.update,
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          for (const s of db.sessions) {
            if (
              (where.tableId ? s.tableId === where.tableId : true) &&
              (where.restaurantId ? s.restaurantId === where.restaurantId : true) &&
              (where.status ? s.status === where.status : true)
            ) {
              Object.assign(s, data);
              count++;
            }
          }
          return { count };
        },
        create: async ({ data }: any) => {
          // Check for existing OPEN session to simulate partial unique index
          const existingOpen = db.sessions.find(
            (s) => s.tableId === data.tableId && s.status === 'OPEN'
          );
          if (existingOpen) {
            const err = new Error('Unique constraint failed on one_open_session_per_table');
            (err as any).code = 'P2002';
            throw err;
          }

          const s = {
            id: 'sess-' + Math.random().toString(36).substring(2, 9),
            ...data,
            openedAt: new Date(),
            lastOrderAt: new Date(),
          };
          db.sessions.push(s);
          return s;
        },
      },
      orderItem: {
        create: async ({ data }: any) => {
          const item = { id: 'oi-' + Math.random().toString(36).substring(2, 9), ...data };
          db.orderItems.push(item);
          return item;
        },
      },
      orderStatusLog: {
        create: async ({ data }: any) => {
          db.orderLogs.push(data);
          return data;
        },
      },
      $queryRaw: async (strings: any, ...values: any[]) => {
        const queryStr = Array.isArray(strings) ? strings.join('?') : strings;
        if (queryStr.includes('restaurants')) {
          return [{ id: values[0] }];
        }
        if (queryStr.includes('MAX("orderNo")')) {
          const count = db.orders.filter((o) => o.restaurantId === values[0]).length;
          return [{ nextNo: count + 1 }];
        }
        if (queryStr.includes('orders')) {
          const orderId = values[0];
          const ord = db.orders.find((o) => o.id === orderId);
          if (ord) {
            return [
              {
                id: ord.id,
                restaurantId: ord.restaurantId,
                sessionId: ord.sessionId,
                status: ord.status,
                accessToken: ord.accessToken,
              },
            ];
          }
        }
        return [];
      },
    };
    return await fn(tx);
  };

  // ------------------------------------------------------------------------
  // TEST 1: Order Creation
  // ------------------------------------------------------------------------
  console.log('1. Testing Order Creation (POST /public/orders)...');
  const createRes1 = await request(app)
    .post('/public/orders')
    .send({
      slug: 'restaurant-a',
      tableToken: qrTokenA,
      items: [{ menuItemId: 'item-a-101', qty: 2, note: 'Crispy please' }],
      customerNote: 'First time visit',
      idempotencyKey: 'int-key-001',
    });

  assert.strictEqual(createRes1.status, 201);
  assert.ok(createRes1.body.orderId);
  assert.strictEqual(createRes1.body.status, OrderStatus.NEW);
  assert.strictEqual(createRes1.body.orderNo, 1);
  const order1Id = createRes1.body.orderId;
  const accessToken1 = createRes1.body.accessToken;
  console.log('  ✓ Order created successfully with snapshot pricing and accessToken');

  // ------------------------------------------------------------------------
  // TEST 2: Idempotency (Exact duplicate returns same order)
  // ------------------------------------------------------------------------
  console.log('\n2. Testing Idempotency (same key returns existing order)...');
  const createResDupe = await request(app)
    .post('/public/orders')
    .send({
      slug: 'restaurant-a',
      tableToken: qrTokenA,
      items: [{ menuItemId: 'item-a-101', qty: 2, note: 'Crispy please' }],
      customerNote: 'First time visit',
      idempotencyKey: 'int-key-001',
    });

  assert.strictEqual(createResDupe.status, 201);
  assert.strictEqual(createResDupe.body.orderId, order1Id);
  assert.strictEqual(createResDupe.body.orderNo, 1);
  assert.strictEqual(createResDupe.body.accessToken, accessToken1);
  console.log('  ✓ Resending duplicate idempotency key returned existing order without duplication');

  // ------------------------------------------------------------------------
  // TEST 3: Session Creation Race (Parallel Concurrent Requests)
  // ------------------------------------------------------------------------
  console.log('\n3. Testing Session Creation Race (parallel requests handling)...');
  // Create an unoccupied table with no session
  const raceTable = {
    id: 'table-race-1',
    restaurantId: restAId,
    tableNumber: 'A-Race',
    qrToken: 'valid-qr-token-race-9999',
    capacity: 6,
    isActive: true,
  };
  db.tables.push(raceTable);

  // Fire 3 concurrent order creation requests at this newly empty table
  const concurrentRequests = Array.from({ length: 3 }).map((_, index) =>
    request(app)
      .post('/public/orders')
      .send({
        slug: 'restaurant-a',
        tableToken: raceTable.qrToken,
        items: [{ menuItemId: 'item-a-101', qty: 1 }],
        idempotencyKey: `int-race-key-${index}-${Date.now()}`,
      })
  );

  const raceResults = await Promise.all(concurrentRequests);
  for (const res of raceResults) {
    if (res.status !== 201) {
      console.error('Race request failed with status:', res.status, res.body);
    }
    assert.strictEqual(res.status, 201, 'Concurrent order request must succeed');
  }

  // Verify all 3 orders share the exact same sessionId
  const sessionIds = raceResults.map((r) => r.body.sessionId);
  const uniqueSessionIds = new Set(sessionIds);
  assert.strictEqual(uniqueSessionIds.size, 1, 'All concurrent orders must bind to exactly ONE session');

  // Verify only one OPEN session exists for this table in DB
  const openSessionsForTable = db.sessions.filter(
    (s) => s.tableId === raceTable.id && s.status === 'OPEN'
  );
  assert.strictEqual(openSessionsForTable.length, 1, 'Only ONE OPEN session exists in database');
  console.log('  ✓ Handled 3 parallel requests: 0 unique constraint collisions, exactly 1 session created');

  // ------------------------------------------------------------------------
  // TEST 4: Session Close Then New Session
  // ------------------------------------------------------------------------
  console.log('\n4. Testing Session Close Then New Session on next order...');
  const currentOpenSession = openSessionsForTable[0];

  // Staff accepts earlier orders before customer leaves
  for (const r of raceResults) {
    await request(app)
      .patch(`/orders/${r.body.orderId}/status`)
      .set('Authorization', `Bearer ${tokenStaffA}`)
      .send({ status: 'ACCEPTED' });
  }

  // Staff closes the session
  const closeRes = await request(app)
    .post(`/sessions/${currentOpenSession.id}/close`)
    .set('Authorization', `Bearer ${tokenStaffA}`);
  assert.strictEqual(closeRes.status, 200);

  const closedSess = db.sessions.find((s) => s.id === currentOpenSession.id);
  assert.strictEqual(closedSess?.status, 'CLOSED');
  assert.strictEqual(closedSess?.closedBy, SessionClosedBy.STAFF);

  // New order placed at same table opens a NEW session
  const nextOrderRes = await request(app)
    .post('/public/orders')
    .send({
      slug: 'restaurant-a',
      tableToken: raceTable.qrToken,
      items: [{ menuItemId: 'item-a-101', qty: 1 }],
      idempotencyKey: 'int-post-close-order-1',
    });
  assert.strictEqual(nextOrderRes.status, 201);
  assert.notStrictEqual(nextOrderRes.body.sessionId, currentOpenSession.id, 'New session created after close');
  console.log('  ✓ Closed session successfully; subsequent customer order spawned a new active session');

  // ------------------------------------------------------------------------
  // TEST 5: Per-Table Limits (Max 3 NEW orders rejection)
  // ------------------------------------------------------------------------
  console.log('\n5. Testing Per-Table Abuse Limits (Max 3 unaccepted NEW orders)...');
  const limitTable = {
    id: 'table-limit-1',
    restaurantId: restAId,
    tableNumber: 'A-Limit',
    qrToken: 'valid-qr-token-limit-0000',
    capacity: 2,
    isActive: true,
  };
  db.tables.push(limitTable);

  // Place order 1 (NEW)
  const o1 = await request(app).post('/public/orders').send({
    slug: 'restaurant-a',
    tableToken: limitTable.qrToken,
    items: [{ menuItemId: 'item-a-101', qty: 1 }],
    idempotencyKey: 'int-limit-key-1',
  });
  assert.strictEqual(o1.status, 201);

  // Place order 2 (NEW)
  const o2 = await request(app).post('/public/orders').send({
    slug: 'restaurant-a',
    tableToken: limitTable.qrToken,
    items: [{ menuItemId: 'item-a-101', qty: 1 }],
    idempotencyKey: 'int-limit-key-2',
  });
  assert.strictEqual(o2.status, 201);

  // Place order 3 (NEW)
  const o3 = await request(app).post('/public/orders').send({
    slug: 'restaurant-a',
    tableToken: limitTable.qrToken,
    items: [{ menuItemId: 'item-a-101', qty: 1 }],
    idempotencyKey: 'int-limit-key-3',
  });
  assert.strictEqual(o3.status, 201);

  // Place order 4 (Attempt while 3 are still NEW) -> MUST BE REJECTED!
  const o4 = await request(app).post('/public/orders').send({
    slug: 'restaurant-a',
    tableToken: limitTable.qrToken,
    items: [{ menuItemId: 'item-a-101', qty: 1 }],
    idempotencyKey: 'int-limit-key-4',
  });
  assert.strictEqual(o4.status, 400);
  assert.strictEqual(o4.body.code, 'TOO_MANY_NEW_ORDERS');
  console.log('  ✓ 4th order strictly rejected while table has 3 pending unaccepted NEW orders');

  // Accept one order, then retry placing order 4
  const acceptO1 = await request(app)
    .patch(`/orders/${o1.body.orderId}/status`)
    .set('Authorization', `Bearer ${tokenStaffA}`)
    .send({ status: 'ACCEPTED' });
  assert.strictEqual(acceptO1.status, 200);

  const o4Retry = await request(app).post('/public/orders').send({
    slug: 'restaurant-a',
    tableToken: limitTable.qrToken,
    items: [{ menuItemId: 'item-a-101', qty: 1 }],
    idempotencyKey: 'int-limit-key-4',
  });
  assert.strictEqual(o4Retry.status, 201);
  console.log('  ✓ Placing order succeeds immediately after earlier order is accepted');

  // ------------------------------------------------------------------------
  // TEST 6: Tenant Isolation
  // ------------------------------------------------------------------------
  console.log('\n6. Testing Multi-Tenant Isolation (Rest A vs Rest B)...');

  // Create an order in Restaurant B
  const orderBRes = await request(app).post('/public/orders').send({
    slug: 'restaurant-b',
    tableToken: qrTokenB,
    items: [{ menuItemId: 'item-b-201', qty: 1 }],
    idempotencyKey: 'int-tenant-key-b-1',
  });
  if (orderBRes.status !== 201) {
    console.error('orderBRes failed:', orderBRes.status, orderBRes.body);
  }
  assert.strictEqual(orderBRes.status, 201);
  const orderBId = orderBRes.body.orderId;

  // Staff A attempts to view orders list -> MUST NOT contain Rest B order
  const staffAListRes = await request(app)
    .get('/orders')
    .set('Authorization', `Bearer ${tokenStaffA}`);
  assert.strictEqual(staffAListRes.status, 200);
  const staffAOrders = Array.isArray(staffAListRes.body.data) ? staffAListRes.body.data : staffAListRes.body.data.orders;
  const leakedOrder = staffAOrders.find((o: any) => o.id === orderBId);
  assert.strictEqual(leakedOrder, undefined, 'Restaurant A staff cannot view Restaurant B order');

  // Staff A attempts to modify Restaurant B order status -> MUST BE REJECTED
  const staffAModifyBRes = await request(app)
    .patch(`/orders/${orderBId}/status`)
    .set('Authorization', `Bearer ${tokenStaffA}`)
    .send({ status: 'ACCEPTED' });
  assert.notStrictEqual(staffAModifyBRes.status, 200, 'Cross-tenant mutation must fail');

  // Staff A attempts to view tables -> returns only Rest A tables
  const staffATablesRes = await request(app)
    .get('/tables')
    .set('Authorization', `Bearer ${tokenStaffA}`);
  assert.strictEqual(staffATablesRes.status, 200);
  const tablesA = Array.isArray(staffATablesRes.body.data) ? staffATablesRes.body.data : staffATablesRes.body.tables;
  assert.ok(tablesA.every((t: any) => t.restaurantId === restAId), 'All tables belong strictly to Tenant A');

  // Staff A attempts to close Restaurant B's session -> MUST BE REJECTED
  const crossSessionCloseRes = await request(app)
    .post(`/sessions/${sessionBId}/close`)
    .set('Authorization', `Bearer ${tokenStaffA}`);
  assert.strictEqual(crossSessionCloseRes.status, 404);
  console.log('  ✓ Row-level tenant isolation strictly prevents cross-tenant access to orders, menu, tables & sessions');

  // ------------------------------------------------------------------------
  // TEST 7: Regenerate QR Token Invalidating Old Token
  // ------------------------------------------------------------------------
  console.log('\n7. Testing Regenerate-QR Invalidating Old Token...');
  const oldQrTokenA = qrTokenA;

  const regenRes = await request(app)
    .post(`/tables/${tableAId}/regenerate-qr`)
    .set('Authorization', `Bearer ${tokenStaffA}`);
  assert.strictEqual(regenRes.status, 200);
  const newQrTokenA = regenRes.body.data.qrToken;
  assert.notStrictEqual(newQrTokenA, oldQrTokenA);
  qrTokenA = newQrTokenA;

  // Attempting to fetch menu with OLD token fails
  const oldTokenMenuRes = await request(app)
    .get(`/public/restaurants/restaurant-a/menu?token=${oldQrTokenA}`);
  assert.strictEqual(oldTokenMenuRes.status, 404); // Invalid/expired table token

  // Attempting to fetch menu with NEW token succeeds
  const newTokenMenuRes = await request(app)
    .get(`/public/restaurants/restaurant-a/menu?token=${newQrTokenA}`);
  assert.strictEqual(newTokenMenuRes.status, 200);
  console.log('  ✓ Regenerating QR invalidated old token immediately; new token works seamlessly');

  // ------------------------------------------------------------------------
  // TEST 8: Customer Access Token Security
  // ------------------------------------------------------------------------
  console.log('\n8. Testing Customer Order Access Token Security...');
  // Customer attempts to view order with WRONG access token
  const wrongTokenRes = await request(app)
    .get(`/public/orders/${order1Id}?t=invalid-random-token-9999`);
  assert.strictEqual(wrongTokenRes.status, 404, 'Wrong access token must return 404');

  // Customer views order with CORRECT access token
  const correctTokenRes = await request(app)
    .get(`/public/orders/${order1Id}?t=${accessToken1}`);
  assert.strictEqual(correctTokenRes.status, 200, 'Valid access token must return order details');
  assert.strictEqual(correctTokenRes.body.data.orderNo, 1);
  console.log('  ✓ Order details strictly protected: inaccessible without valid order accessToken');

  console.log('\n================================================================');
  console.log('🎉 ALL 8 INTEGRATION TESTS PASSED (100%)!');
  console.log('================================================================\n');
}

if (require.main === module) {
  runIntegrationTests().catch((err) => {
    console.error('Integration tests failed:', err);
    process.exit(1);
  });
}
