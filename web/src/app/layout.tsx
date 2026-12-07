import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@ibm/plex-sans-kr/css/ibm-plex-sans-kr-default.min.css";
import "./globals.scss";
import { Shell } from "@/components/Shell";
import { SessionProvider } from "@/lib/session";

export const metadata: Metadata = {
  title: "ALPHA",
  description: "선박 에너지 절감 설비의 검증 절감액 분배 명부",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
