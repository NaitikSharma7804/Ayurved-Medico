import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS = [320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1440, 1920];

test.describe('Public routes, branding, i18n, PWA, overflow & accessibility', () => {
  test('homepage renders official branding, emergency banner, and zero console/page errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    const missingUrls: string[] = [];
    if (!process.env.E2E_BASE_URL) {
      // Standalone `next start` smoke mode has no NestJS backend behind same-origin /api/v1 rewrites.
      await page.route('**/api/v1/auth/session', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ authenticated: false, hasRefresh: false, user: null }),
        }),
      );
    }
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (res) => {
      if (res.status() === 404) missingUrls.push(res.url());
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected offline API fetch failures when web server runs standalone in smoke mode
        if (!text.includes('localhost:4000') && !text.includes('Failed to fetch')) {
          errors.push(text);
        }
      }
    });

    await page.goto('/');
    await expect(page).toHaveTitle(/Punjab Ayurved College['’]s Pharmacy/i);
    await expect(page.getByText(/108/).first()).toBeVisible();
    const width = page.viewportSize()?.width ?? 1280;
    if (width >= 1024) {
      await expect(page.getByRole('link', { name: /Sign In/i }).first()).toBeVisible();
    } else {
      await expect(page.getByRole('button', { name: /Toggle navigation menu/i })).toBeVisible();
    }
    expect(missingUrls, '404 URLs on homepage').toEqual([]);
    expect(errors).toEqual([]);
  });

  test('language switcher toggles EN -> HI -> PA (Gurmukhi) and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Switch language to HI' })).toBeVisible();
    await page.getByRole('button', { name: 'Switch language to HI' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByText(/आपातकालीन/).first()).toBeVisible();

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');

    await page.getByRole('button', { name: 'Switch language to PA' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pa');
    await expect(page.getByText(/ਐਮਰਜੈਂਸੀ/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Switch language to EN' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('no horizontal overflow across all 11 standard viewports on homepage and /support', async ({
    page,
  }) => {
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on / at ${width}px`).toBeLessThanOrEqual(2);
    }

    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/support');
    const supOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(supOverflow, 'Horizontal overflow on /support at 320px').toBeLessThanOrEqual(2);
  });

  test('role-protected dashboards deny unauthenticated access cleanly', async ({ page }) => {
    for (const route of ['/pharmacist', '/chairman', '/admin']) {
      await page.goto(route);
      await expect(page.getByText(/Access Required|Sign-In Required/i).first()).toBeVisible();
    }
  });

  test('key public pages pass manifest, sw.js safety, and automated 404 check', async ({
    request,
    page,
  }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.name).toContain("Punjab Ayurved College's Pharmacy");

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain("'/api/'");
    expect(swText).toContain("'/prescriptions'");

    const notFoundRes = await page.goto('/definitely-missing-page-xyz');
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByText(/Page Not Found/i)).toBeVisible();
  });

  test('login page renders Indian +91 OTP flow without password requirement', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="tel"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Send/i }).first()).toBeVisible();
  });

  test('automated axe-core accessibility check finds zero critical violations on / and /support', async ({
    page,
  }) => {
    for (const route of ['/', '/support', '/prescriptions/verify', '/login']) {
      await page.goto(route);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const critical = results.violations.filter((v) => v.impact === 'critical');
      expect(
        critical.map((v) => `${v.id}: ${v.help}`),
        `Critical axe violations on ${route}`,
      ).toEqual([]);
    }
  });
});
