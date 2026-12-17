import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { ACTIVE_CITY } from "@/lib/city-config";

export const metadata: Metadata = {
  title: "Kayıt Ol | CityRush",
  description: `CityRush ${ACTIVE_CITY.city}'de yeni oyuncu hesabı oluşturun.`,
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Yeni Oyuncu Kaydı"
      subtitle={`Oyuncu adını seç ve ${ACTIVE_CITY.city} bölgelerinde rekabete katıl.`}
    >
      <RegisterForm />
    </AuthShell>
  );
}
