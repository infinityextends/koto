import { expect, test } from "@playwright/test";

test.describe("Koto E2E Smoke Suite", () => {
  test("redirects unauthenticated /dashboard and /trip/* to /login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/trip/00000000-0000-0000-0000-000000000000");
    await expect(page).toHaveURL(/\/login/);
  });

  test("renders /login with warm #FAF9F5 canvas, no #000000, no console errors, and no overflow", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login", { waitUntil: "networkidle" });

    // Check background is warm #FAF9F5 (rgb(250, 249, 245))
    const bodyBg = await page.evaluate(() => {
      return getComputedStyle(document.body).backgroundColor;
    });
    expect(bodyBg).toBe("rgb(250, 249, 245)");

    // Check zero pure #000000 (rgb(0, 0, 0)) text or backgrounds on visible elements
    const pureBlackCount = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll("body, body *"));
      let count = 0;
      for (const el of elements) {
        const style = getComputedStyle(el);
        if (
          style.color === "rgb(0, 0, 0)" ||
          style.backgroundColor === "rgb(0, 0, 0)"
        ) {
          count++;
        }
      }
      return count;
    });
    expect(pureBlackCount).toBe(0);

    // Check zero horizontal overflow at desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(desktopOverflow).toBe(false);

    // Check zero horizontal overflow at mobile (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("renders /share/invalid-token-123 safely with noindex, nofollow", async ({
    page,
  }) => {
    await page.goto("/share/invalid-token-123", { waitUntil: "networkidle" });

    // Verify noindex, nofollow meta tag
    const robotsMeta = page.locator('meta[name="robots"]');
    await expect(robotsMeta).toHaveAttribute("content", /noindex/i);
    await expect(robotsMeta).toHaveAttribute("content", /nofollow/i);

    // Verify safe invalid state message (no crash / 500)
    await expect(page.locator("body")).not.toContainText("Application error");
  });

  test("serves /robots.txt disallowing private and shared routes", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("Disallow: /trip/");
    expect(text).toContain("Disallow: /share/");
    expect(text).toContain("Disallow: /dashboard/");
    expect(text).toContain("Disallow: /api/");
  });

  test("enforces auth guards on v2 cloud, members, and expenses API routes", async ({
    request,
  }) => {
    const cloudRes = await request.get("/api/cloud/google/status");
    expect(cloudRes.status()).toBe(401);

    const membersRes = await request.get(
      "/api/trips/00000000-0000-0000-0000-000000000000/members"
    );
    expect(membersRes.status()).toBe(401);

    const expensesRes = await request.get(
      "/api/trips/00000000-0000-0000-0000-000000000000/expenses"
    );
    expect(expensesRes.status()).toBe(401);
  });
});
