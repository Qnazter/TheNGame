import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  variable: "--font-sans-thai",
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "Party Game Hub · Christmas Dinner Edition",
  description:
    "เว็บแอปพลิเคชันรวม 4 เกมปาร์ตี้สำหรับเล่นกับเพื่อนผ่านมือถือในงานเลี้ยง",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#09090B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${ibmPlexThai.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#09090B] text-zinc-50 font-sans selection:bg-rose-600/30 selection:text-rose-100">
        {/* Ambient Christmas Dinner Glow (radial-gradient avoids expensive GPU blur filters on mobile) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(225,29,72,0.14)_0%,transparent_70%)]" />
          <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.12)_0%,transparent_70%)]" />
        </div>
        <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-8 pt-4">
          {children}
        </div>
      </body>
    </html>
  );
}
