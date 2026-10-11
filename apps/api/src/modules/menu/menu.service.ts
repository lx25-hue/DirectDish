import { prisma } from '../../config/prisma';
import { getTenantPrisma } from '../tenant/tenant.prisma';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateMenuItemInput,
  UpdateMenuItemInput,
} from './menu.schema';

export class MenuService {
  // ==========================================
  // Category Operations (Tenant Scoped)
  // ==========================================

  async createCategory(restaurantId: string, input: CreateCategoryInput) {
    const tenantDb = getTenantPrisma(restaurantId);

    // Verify duplicate within this restaurant
    const existing = await tenantDb.category.findFirst({
      where: { name: input.name },
    });
    if (existing) {
      throw new Error(`Category with name '${input.name}' already exists.`);
    }

    return tenantDb.category.create({
      data: {
        restaurantId,
        name: input.name,
        displayOrder: input.displayOrder ?? 0,
      },
    });
  }

  async listCategories(restaurantId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    return tenantDb.category.findMany({
      orderBy: { displayOrder: 'asc' },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });
  }

  async getCategoryById(restaurantId: string, categoryId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    const category = await tenantDb.category.findFirst({
      where: { id: categoryId },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
        },
      },
    });

    if (!category) {
      throw new Error('Category not found or does not belong to this restaurant.');
    }

    return category;
  }

  async updateCategory(
    restaurantId: string,
    categoryId: string,
    input: UpdateCategoryInput
  ) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getCategoryById(restaurantId, categoryId);

    return tenantDb.category.update({
      where: { id: categoryId },
      data: input,
    });
  }

  async deleteCategory(restaurantId: string, categoryId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getCategoryById(restaurantId, categoryId);

    return tenantDb.category.delete({
      where: { id: categoryId },
    });
  }

  async reorderCategories(
    restaurantId: string,
    items: { id: string; displayOrder: number }[]
  ) {
    const tenantDb = getTenantPrisma(restaurantId);

    const updates = items.map((item) =>
      tenantDb.category.update({
        where: { id: item.id },
        data: { displayOrder: item.displayOrder },
      })
    );

    return prisma.$transaction(updates);
  }

  // ==========================================
  // Menu Item Operations (Tenant Scoped)
  // ==========================================

  async createMenuItem(restaurantId: string, input: CreateMenuItemInput) {
    const tenantDb = getTenantPrisma(restaurantId);

    // Verify category belongs to this restaurant
    const category = await tenantDb.category.findFirst({
      where: { id: input.categoryId },
    });
    if (!category) {
      throw new Error('Specified category not found in this restaurant.');
    }

    return tenantDb.menuItem.create({
      data: {
        restaurantId,
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        price: input.price,
        displayOrder: input.displayOrder ?? 0,
        isAvailable: input.isAvailable ?? true,
        imageUrl: input.imageUrl || null,
      },
    });
  }

  async listMenuItems(restaurantId: string, categoryId?: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    return tenantDb.menuItem.findMany({
      where: categoryId ? { categoryId } : undefined,
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async getMenuItemById(restaurantId: string, itemId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    const item = await tenantDb.menuItem.findFirst({
      where: { id: itemId },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    if (!item) {
      throw new Error('Menu item not found or does not belong to this restaurant.');
    }

    return item;
  }

  async updateMenuItem(
    restaurantId: string,
    itemId: string,
    input: UpdateMenuItemInput
  ) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getMenuItemById(restaurantId, itemId);

    if (input.categoryId) {
      const category = await tenantDb.category.findFirst({
        where: { id: input.categoryId },
      });
      if (!category) {
        throw new Error('Target category not found in this restaurant.');
      }
    }

    return tenantDb.menuItem.update({
      where: { id: itemId },
      data: {
        ...input,
        imageUrl: input.imageUrl !== undefined ? input.imageUrl || null : undefined,
      },
    });
  }

  async deleteMenuItem(restaurantId: string, itemId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getMenuItemById(restaurantId, itemId);

    return tenantDb.menuItem.delete({
      where: { id: itemId },
    });
  }

  async toggleItemAvailability(
    restaurantId: string,
    itemId: string,
    explicitValue?: boolean
  ) {
    const tenantDb = getTenantPrisma(restaurantId);
    const existing = await this.getMenuItemById(restaurantId, itemId);

    const nextAvailability =
      typeof explicitValue === 'boolean' ? explicitValue : !existing.isAvailable;

    return tenantDb.menuItem.update({
      where: { id: itemId },
      data: {
        isAvailable: nextAvailability,
      },
    });
  }

  async reorderMenuItems(
    restaurantId: string,
    items: { id: string; displayOrder: number }[]
  ) {
    const tenantDb = getTenantPrisma(restaurantId);

    const updates = items.map((item) =>
      tenantDb.menuItem.update({
        where: { id: item.id },
        data: { displayOrder: item.displayOrder },
      })
    );

    return prisma.$transaction(updates);
  }
}

export const menuService = new MenuService();
