import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://apitree.vercel.app"
  ),
  title: {
    default: "ApiTree — Interactive API Branch & Dependency Visualizer",
    template: "%s · ApiTree",
  },
  description:
    "Open-source visualizer for API branches, endpoint dependencies, and connected project impact. Import OpenAPI 3.x specs and export JSON or Mermaid diagrams.",
  keywords: [
    "API visualizer",
    "OpenAPI graph",
    "API dependency tree",
    "endpoint topology",
    "impact analysis",
    "open source",
  ],
  openGraph: {
    title: "ApiTree — Interactive API Branch & Dependency Visualizer",
    description:
      "Map API services, endpoint branches, inter-endpoint dependencies, and connected projects on one interactive canvas.",
    type: "website",
    siteName: "ApiTree",
    images: [
      {
        url: "/brand/apitree-banner.png",
        width: 1280,
        height: 720,
        alt: "ApiTree — Interactive API Branch & Dependency Visualizer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ApiTree — Interactive API Branch & Dependency Visualizer",
    description:
      "Map API services, endpoint branches, inter-endpoint dependencies, and connected projects on one interactive canvas.",
    images: ["/brand/apitree-banner.png"],
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('apitree.theme');
    if (saved === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen font-sans selection:bg-sky-500/25 selection:text-sky-900 dark:selection:text-sky-100">
        <AppProviders>{children}</AppProviders>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
