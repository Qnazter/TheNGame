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
  themeColor: "#050507",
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
      <body className="min-h-full bg-[#050507] text-zinc-50 font-sans selection:bg-sky-400/30 selection:text-sky-100">
        {/* Subtle top ambient glow (zero-blur radial gradient) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="absolute -top-40 left-1/2 h-80 w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(125,211,252,0.09)_0%,rgba(216,180,254,0.05)_45%,transparent_72%)]" />
        </div>
        <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-8 pt-4">
          {children}
        </div>
      </body>
    </html>
  );
}
