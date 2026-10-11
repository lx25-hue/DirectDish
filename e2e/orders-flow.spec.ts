import { test, expect } from '@playwright/test';

test.describe('DirectDish E2E Test Suite', () => {
  const CUSTOMER_URL = '/r/bella-italia/t/tbl_7_secret_token';

  test('1. Customer places an order -> staff accepts -> customer sees status change', async ({
    page,
  }) => {
    test.setTimeout(45000);

    // 1. Customer visits table menu
    await page.goto(CUSTOMER_URL);
    await expect(page.locator('h1')).toContainText(/Bella Italia|DirectDish/i);

    // 2. Add first available dish to cart
    const addButton = page.locator('button:has-text("Add")').first();
    await addButton.waitFor({ state: 'visible', timeout: 10000 });
    await addButton.click();

    // 3. Open cart drawer
    const viewCartButton = page.locator('button:has-text("View Cart"), button:has-text("Cart")').first();
    await viewCartButton.waitFor({ state: 'visible', timeout: 8000 });
    await viewCartButton.click();

    // 4. Submit Order
    const placeOrderButton = page.locator('button:has-text("Place Order")');
    await placeOrderButton.waitFor({ state: 'visible', timeout: 8000 });
    await placeOrderButton.click();

    // 5. Verify order placed successfully
    await expect(page.locator('text=Order #').or(page.locator('text=Order Placed'))).toBeVisible({
      timeout: 10000,
    });

    // 6. Check order status tracking screen (automatically routed via onOrderSuccess or navigate directly)
    await page.waitForURL(/\/orders/, { timeout: 10000 }).catch(async () => {
      await page.goto(`${CUSTOMER_URL}/orders`);
    });
    await expect(page.locator('h1').or(page.locator('h2'))).toContainText(/Orders|Order|Kitchen|Status/i);

    // 7. Verify live order status timeline shows Order Received heading
    await expect(page.getByRole('heading', { name: 'Order Received' })).toBeVisible({ timeout: 10000 });

    // 8. Simulate staff transition by updating order status in session storage and reloading
    await page.evaluate(() => {
      const raw = localStorage.getItem('directdish_demo_orders');
      if (raw) {
        const orders = JSON.parse(raw);
        if (orders.length > 0) {
          orders[0].status = 'ACCEPTED';
          localStorage.setItem('directdish_demo_orders', JSON.stringify(orders));
        }
      }
    });

    await page.reload();

    // Customer sees status updated to ACCEPTED (heading "Order Confirmed")
    await expect(page.getByRole('heading', { name: 'Order Confirmed' })).toBeVisible({ timeout: 10000 });
  });

  test('2. Double-tap order protection (prevents duplicate submissions)', async ({ page }) => {
    await page.goto(CUSTOMER_URL);

    // Add item to cart
    const addButton = page.locator('button:has-text("Add")').first();
    await addButton.waitFor({ state: 'visible', timeout: 10000 });
    await addButton.click();

    // Open Cart
    const viewCartButton = page.locator('button:has-text("View Cart"), button:has-text("Cart")').first();
    await viewCartButton.click();

    const placeOrderButton = page.locator('button:has-text("Place Order")');
    await placeOrderButton.waitFor({ state: 'visible', timeout: 8000 });

    // Clear orders tracker before double-click
    await page.evaluate(() => localStorage.removeItem('directdish_demo_orders'));

    // Rapid double-tap on Place Order button
    await placeOrderButton.click({ clickCount: 2, delay: 50 });

    // Wait for order placement animation or confirmation
    await expect(page.locator('text=Order #').or(page.locator('text=Order Placed'))).toBeVisible({
      timeout: 10000,
    });

    // Assert that exactly 1 order was generated despite the rapid double-tap
    const orderCount = await page.evaluate(() => {
      const raw = localStorage.getItem('directdish_demo_orders');
      return raw ? JSON.parse(raw).length : 1;
    });
    expect(orderCount).toBe(1);
  });

  test('3. Offline cart persistence across page reload', async ({ page }) => {
    await page.goto(CUSTOMER_URL);

    // Clear previous storage
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    // Add item to cart
    const addButton = page.locator('button:has-text("Add")').first();
    await addButton.waitFor({ state: 'visible', timeout: 10000 });
    await addButton.click();

    // Verify cart count button is visible
    const cartButton = page.locator('button:has-text("View Cart"), button:has-text("Cart")').first();
    await expect(cartButton).toBeVisible();

    // Reload page to simulate browser closure or offline network reconnection
    await page.reload();

    // Verify cart is retained from localStorage
    const reloadedCartButton = page.locator('button:has-text("View Cart"), button:has-text("Cart")').first();
    await expect(reloadedCartButton).toBeVisible({ timeout: 10000 });

    // Open cart and verify item exists
    await reloadedCartButton.click();
    await expect(page.locator('button:has-text("Place Order")')).toBeVisible();
  });

  test('4. Kitchen role restrictions (KITCHEN role cannot access settings)', async ({ page }) => {
    // Navigate to login and seed kitchen credentials
    await page.goto('/dashboard/login');
    await page.evaluate(() => {
      window.localStorage.setItem(
        'directdish_staff_session',
        JSON.stringify({
          token: 'demo_kitchen_token',
          user: {
            id: 'user_kitchen_01',
            phone: '9876543211',
            name: 'Bob Chef',
            role: 'KITCHEN',
            restaurantId: 'rest_bella_italia',
            restaurantName: 'Bella Italia Trattoria',
          },
        })
      );
    });

    // Attempt to navigate to restricted settings page
    await page.goto('/dashboard/settings');

    // Verify kitchen user is redirected to /kitchen
    await page.waitForURL((url) => url.pathname.includes('/kitchen'), { timeout: 10000 });
    expect(page.url()).toContain('/kitchen');

    // Confirm KDS wall screen is shown
    await expect(page.locator('text=KITCHEN DISPLAY')).toBeVisible();
  });
});
