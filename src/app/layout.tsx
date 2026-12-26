import type { Metadata } from "next";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  Archivo,
  Atkinson_Hyperlegible_Next,
  Big_Shoulders,
  JetBrains_Mono,
} from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: `CityRush | ${ACTIVE_CITY.city} Tactical Urban Territory Game`,
  description:
    "Şehirleri keşfet, görevleri tamamla, H3 bölgelerinde hakimiyet kur ve canlı liderlik tablosunda yüksel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`dark ${archivo.variable} ${atkinson.variable} ${bigShoulders.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <QueryProvider>
          {children}
          <Toaster theme="dark" position="bottom-right" richColors />
        </QueryProvider>
      </body>
    </html>
  );
}
