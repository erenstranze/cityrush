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

  test("login -> dashboard -> missions -> complete -> verify XP on profile", async ({
    page,
  }) => {
    const email = process.env.E2E_USER_EMAIL;
    const password = process.env.E2E_USER_PASSWORD;

    test.skip(
      !email || !password,
      "Set E2E_USER_EMAIL and E2E_USER_PASSWORD in an unrestricted DB network to run the live mission completion E2E test.",
    );

    await page.goto("/login");
    await page.getByLabel("E-posta").fill(email!);
    await page.getByLabel("Şifre").fill(password!);
    await page.getByRole("button", { name: "Giriş Yap" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await page.getByRole("link", { name: "Missions" }).click();
    await expect(page).toHaveURL(/\/missions/);

    const completeBtn = page
      .getByRole("button", { name: "Görevi tamamla" })
      .first();
    await expect(completeBtn).toBeVisible();
    await completeBtn.click();

    await expect(page.getByRole("status").filter({ hasText: /XP.*etki/ })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText(/Toplam XP/)).toBeVisible();

    await page.getByRole("link", { name: "Leaderboard" }).click();
    await expect(page).toHaveURL(/\/leaderboard/);
    await expect(page.getByText("Oyuncu sıralaması")).toBeVisible();

    await page.getByRole("link", { name: "Activity" }).click();
    await expect(page).toHaveURL(/\/activity/);
    await expect(page.getByText(/görevini tamamladı/).first()).toBeVisible();
  });
});
