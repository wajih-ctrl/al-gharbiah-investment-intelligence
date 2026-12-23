import type { Metadata, Viewport } from "next";
import { Figtree, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic-face",
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "Al Gharbiah · Investment Intelligence",
    template: "%s · Al Gharbiah Investment Intelligence",
  },
  description:
    "AI Investment Intelligence Platform for Al Gharbiah — feasibility, scenarios and board-ready investment summaries. Clickable prototype.",
  icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = {
  themeColor: "#161c2d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" className={`${figtree.variable} ${arabic.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
