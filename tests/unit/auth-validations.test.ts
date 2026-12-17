import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import { updateProfileSchema } from "@/lib/validations/profile";

describe("registerSchema", () => {
  it("accepts a valid registration payload and normalizes email/username", () => {
    const result = registerSchema.safeParse({
      email: "  Eren.Test@example.com ",
      username: "Eren_06",
      displayName: "Eren Stranze",
      password: "CityRush2026",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("eren.test@example.com");
      expect(result.data.username).toBe("eren_06");
      expect(result.data.displayName).toBe("Eren Stranze");
    }
  });

  it("rejects an invalid email address", () => {
    const result = registerSchema.safeParse({
      email: "not-an-email",
      username: "eren_06",
      displayName: "Eren",
      password: "CityRush2026",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toBeDefined();
    }
  });

  it("rejects a short password or password lacking letters/digits", () => {
    const shortResult = registerSchema.safeParse({
      email: "eren@example.com",
      username: "eren_06",
      displayName: "Eren",
      password: "Ab1",
    });
    expect(shortResult.success).toBe(false);

    const noDigitResult = registerSchema.safeParse({
      email: "eren@example.com",
      username: "eren_06",
      displayName: "Eren",
      password: "OnlyLettersPassword",
    });
    expect(noDigitResult.success).toBe(false);
  });

  it("rejects invalid usernames (special characters, too short, too long)", () => {
    const withHyphen = registerSchema.safeParse({
      email: "eren@example.com",
      username: "eren-06",
      displayName: "Eren",
      password: "CityRush2026",
    });
    expect(withHyphen.success).toBe(false);

    const tooShort = registerSchema.safeParse({
      email: "eren@example.com",
      username: "ab",
      displayName: "Eren",
      password: "CityRush2026",
    });
    expect(tooShort.success).toBe(false);

    const tooLong = registerSchema.safeParse({
      email: "eren@example.com",
      username: "a_very_long_username_21",
      displayName: "Eren",
      password: "CityRush2026",
    });
    expect(tooLong.success).toBe(false);
  });

  it("rejects an empty display name", () => {
    const result = registerSchema.safeParse({
      email: "eren@example.com",
      username: "eren_06",
      displayName: "   ",
      password: "CityRush2026",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.displayName).toBeDefined();
    }
  });
});

describe("loginSchema", () => {
  it("accepts valid email and password", () => {
    const result = loginSchema.safeParse({
      email: "eren@example.com",
      password: "CityRush2026",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({
      email: "eren@example.com",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("updateProfileSchema", () => {
  it("accepts valid displayName, bio, and allowed avatarColor", () => {
    const result = updateProfileSchema.safeParse({
      displayName: "Eren Updated",
      bio: "Adalar ve Porsuk hattı koşucusu.",
      avatarColor: "#06B6D4",
    });
    expect(result.success).toBe(true);
  });

  it("rejects disallowed avatarColor or empty displayName", () => {
    const badColor = updateProfileSchema.safeParse({
      displayName: "Eren",
      bio: "",
      avatarColor: "#123456",
    });
    expect(badColor.success).toBe(false);

    const emptyName = updateProfileSchema.safeParse({
      displayName: " ",
      bio: "",
      avatarColor: "#F59E0B",
    });
    expect(emptyName.success).toBe(false);
  });
});
