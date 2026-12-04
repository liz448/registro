import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#050B06",
};

export const metadata: Metadata = {
  title: "I.E.P. El Buen Maestro — Sistema Institucional de Gestión Educativa",
  description: "Control Académico, Asistencia y Gestión Educativa de la I.E.P. El Buen Maestro",
  icons: {
    icon: "/logo.jpg",
    apple: "/logo.jpg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Asistencia",
  },
  formatDetection: {
    telephone: false,
  },
};

import { Toaster } from "@/components/ui/sonner";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-[100dvh] flex flex-col selection:bg-[#FFD700] selection:text-[#050B06]">
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "#050B06",
              color: "#FFFFFF",
              border: "1px solid #D4AF37",
              borderRadius: "1rem",
              fontSize: "13px",
              fontWeight: 600,
              boxShadow: "0 14px 30px -10px rgba(5, 11, 6, 0.55)",
            },
          }}
        />
      </body>
    </html>
  );
}
