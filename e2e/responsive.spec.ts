import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'Mobile (360px)', width: 360, height: 740 },
  { name: 'Tablet (768px)', width: 768, height: 1024 },
  { name: 'Laptop (1024px)', width: 1024, height: 768 },
  { name: 'Desktop (1440px)', width: 1440, height: 900 },
];

const PAGES_TO_TEST = [
  { path: '/r/bella-italia/t/tbl_7_secret_token', name: 'Customer Menu' },
  { path: '/r/bella-italia/t/tbl_7_secret_token/orders', name: 'Customer Orders' },
  { path: '/dashboard/orders', name: 'Live Orders Board', auth: true },
  { path: '/dashboard/tables', name: 'Floor View', auth: true },
  { path: '/dashboard/tables/manage', name: 'Tables & QR Management', auth: true },
  { path: '/dashboard/menu', name: 'Menu Catalog', auth: true },
  { path: '/dashboard/reports', name: 'Reports & Analytics', auth: true },
  { path: '/dashboard/settings', name: 'Restaurant Settings', auth: true },
  { path: '/kitchen', name: 'Kitchen KDS Display', auth: true },
  { path: '/admin', name: 'Super Admin Console', adminAuth: true },
];

test.describe('Responsive Layout & No Horizontal Overflow Suite', () => {
  for (const vp of VIEWPORTS) {
    test.describe(`Viewport: ${vp.name}`, () => {
      for (const pageItem of PAGES_TO_TEST) {
        test(`No horizontal overflow on ${pageItem.name} at ${vp.width}px`, async ({
          page,
        }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });

          if (pageItem.auth) {
            await page.addInitScript(() => {
              window.localStorage.setItem(
                'directdish_staff_session',
                JSON.stringify({
                  token: 'demo_manager_token',
                  user: {
                    id: 'user_manager_01',
                    phone: '9876543210',
                    name: 'Alice Manager',
                    role: 'MANAGER',
                    restaurantId: 'rest_bella_italia',
                    restaurantName: 'Bella Italia Trattoria',
                  },
                })
              );
            });
          }

          if (pageItem.adminAuth) {
            await page.addInitScript(() => {
              window.localStorage.setItem(
                'directdish_staff_session',
                JSON.stringify({
                  token: 'demo_super_admin_token',
                  user: {
                    id: 'user_super_admin',
                    phone: '9999999999',
                    name: 'Platform Super Admin',
                    role: 'SUPER_ADMIN',
                    restaurantId: 'platform_system',
                  },
                })
              );
            });
          }

          await page.goto(pageItem.path, { waitUntil: 'domcontentloaded' });
          await page.waitForTimeout(500);

          // Verify documentElement does not horizontally overflow viewport
          const overflow = await page.evaluate(() => {
            const docWidth = document.documentElement.scrollWidth;
            const windowWidth = window.innerWidth;
            return {
              docWidth,
              windowWidth,
              hasOverflow: docWidth > windowWidth + 1, // 1px threshold for subpixel rounding
            };
          });

          expect(
            overflow.hasOverflow,
            `Horizontal overflow on ${pageItem.name} at ${vp.width}px: scrollWidth ${overflow.docWidth}px > innerWidth ${overflow.windowWidth}px`
          ).toBeFalsy();
        });
      }
    });
  }
});
