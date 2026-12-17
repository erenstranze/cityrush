import { expect, test } from "@playwright/test";

test.describe("CityRush Auth & Protected Routes", () => {
  test("redirects unauthenticated visitors from protected routes to /login", async ({
    page,
  }) => {
    for (const protectedRoute of ["/dashboard", "/map", "/profile"]) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?redirectTo=${encodeURIComponent(protectedRoute)}`),
      );
      await expect(
        page.getByRole("heading", { name: "Sektöre Giriş" }),
      ).toBeVisible();
    }
  });

  test("full auth flow: register -> dashboard -> profile update -> logout -> guard", async ({
    page,
  }) => {
    const testEmail = process.env.E2E_TEST_EMAIL;
    const testPassword = process.env.E2E_TEST_PASSWORD ?? "CityRush2026!";

    test.skip(
      !testEmail,
      "Set E2E_TEST_EMAIL to run the live Supabase Cloud registration E2E flow safely without polluting production users.",
    );

    const suffix = Date.now().toString().slice(-6);
    const username = `e2e_user_${suffix}`;

    await page.goto("/register");
    await page.getByLabel("E-posta").fill(testEmail!);
    await page.getByLabel("Kullanıcı Adı").fill(username);
    await page.getByLabel("Görünen Ad").fill("E2E Eskişehir");
    await page.getByLabel("Şifre").fill(testPassword);
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "CityRush Dashboard" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText(`@${username}`)).toBeVisible();

    await page.getByLabel("Görünen Ad").fill("E2E Updated");
    await page.getByLabel("Biyografi").fill("Playwright doğrulama profili");
    await page.getByRole("button", { name: "Avatar rengi: Cyan" }).click();
    await page.getByRole("button", { name: "Değişiklikleri Kaydet" }).click();
    await expect(
      page.getByText("Değişiklikler veritabanına kaydedildi."),
    ).toBeVisible();

    await page.getByRole("button", { name: "Çıkış Yap" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fdashboard/);
  });
});
