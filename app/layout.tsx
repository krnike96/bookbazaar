import type { Metadata } from "next";
import { Lora, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "./lib/AppContext";
import Header from "./components/Header";
import CartDrawer from "./components/CartDrawer";

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "book bazaar //",
  description: "minimalist print editorial literature platform catalog",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${lora.variable} ${ibmPlexMono.variable}`}>
      <body className="antialiased bg-bg-main text-text-primary">
        <AppProvider>
          {/* Global Header and CartDrawer */}
          <Header />
          {children}
          <CartDrawer />
        </AppProvider>
      </body>
    </html>
  );
}