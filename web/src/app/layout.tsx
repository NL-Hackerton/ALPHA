import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.scss";
import { Shell } from "@/components/Shell";
import { SessionProvider } from "@/lib/session";

// The two weights the type tokens use. Both are preloaded; on a slow link the
// metric-adjusted fallback shows first and the swap does not move the layout.
const sans = localFont({
  src: [
    {
      path: "../../node_modules/@ibm/plex-sans-kr/fonts/complete/woff2/hinted/IBMPlexSansKR-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@ibm/plex-sans-kr/fonts/complete/woff2/hinted/IBMPlexSansKR-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--alpha-font-sans",
  display: "swap",
  fallback: ["IBM Plex Sans KR", "system-ui", "sans-serif"],
});

const mono = localFont({
  src: "../../node_modules/@ibm/plex-mono/fonts/complete/woff2/IBMPlexMono-Regular.woff2",
  weight: "400",
  style: "normal",
  variable: "--alpha-font-mono",
  display: "swap",
  fallback: ["IBM Plex Mono", "ui-monospace", "monospace"],
});

// Each screen renders its own <title>; see PageTitle.
export const metadata: Metadata = {
  description: "선박 에너지 절감 설비의 검증 절감액 분배 명부",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
