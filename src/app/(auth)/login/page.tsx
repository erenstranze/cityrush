import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { ACTIVE_CITY } from "@/lib/city-config";

export const metadata: Metadata = {
  title: "Giriş Yap | CityRush",
  description: `CityRush ${ACTIVE_CITY.city} hesabınıza giriş yapın.`,
};

async function LoginFormWithRedirect({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const { redirectTo } = await searchParams;
  return <LoginForm redirectTo={redirectTo} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  return (
    <AuthShell
      title="Sektöre Giriş"
      subtitle={`${ACTIVE_CITY.city} haritasındaki hakimiyetine devam etmek için oturum aç.`}
    >
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithRedirect searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
