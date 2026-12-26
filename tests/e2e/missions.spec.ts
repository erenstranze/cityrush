import { expect, test } from "@playwright/test";

test.describe("CityRush Missions Engine", () => {
  test("guards /missions and /api/missions when unauthenticated", async ({
    page,
    request,
  }) => {
    await page.goto("/missions");
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fmissions/);

    const apiRes = await request.post(
      "/api/missions/22222222-2222-4222-8222-222222222222/complete",
      {
        data: { territoryId: "11111111-1111-4111-8111-111111111111" },
      },
    );
    expect(apiRes.status()).toBe(401);
  });

  test("login -> missions -> CHECK_IN detail -> start/continue gameplay on map", async ({
    page,
  }) => {
    const email = process.env.E2E_USER_EMAIL;
    const password = process.env.E2E_USER_PASSWORD;

    test.skip(
      !email || !password,
      "Set E2E_USER_EMAIL and E2E_USER_PASSWORD in an unrestricted DB network to run the live CHECK_IN gameplay E2E test.",
    );

    await page.goto("/login");
    await page.getByLabel("E-posta").fill(email!);
    await page.getByLabel("Şifre").fill(password!);
    await page.getByRole("button", { name: "Giriş Yap" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await page.getByRole("link", { name: "Missions" }).click();
    await expect(page).toHaveURL(/\/missions/);

    // CHECK_IN görevleri listeden doğrudan tamamlanamaz.
    await expect(page.getByRole("button", { name: /Tamamla/i })).toHaveCount(0);

    const checkInCard = page
      .locator("article")
      .filter({ hasText: "Noktayı Doğrula" })
      .first();
    await expect(checkInCard).toBeVisible();

    const checkInCta = checkInCard.getByRole("link", {
      name: /GÖREVE BAŞLA|HARİTADA DEVAM ET/i,
    });
    await expect(checkInCta).toBeVisible();
    await checkInCta.click();

    if (page.url().includes("/missions/")) {
      await expect(
        page.getByRole("button", { name: /GÖREVİ TAMAMLA|Tamamla/i }),
      ).toHaveCount(0);
      await page.getByRole("button", { name: /GÖREVE BAŞLA/i }).click();
    }

    await expect(page).toHaveURL(/\/map/, { timeout: 15_000 });
    await expect(page.getByText(/Aktif görev · Check-in/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /GÖREVİ DOĞRULA/i }),
    ).toBeVisible();
  });
});
