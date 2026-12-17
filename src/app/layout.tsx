import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "botti | AI-Powered Dashboard",
  description: "Dashboard analítico de disponibilidad de tiendas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
