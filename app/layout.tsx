import { THEME_BOOTSTRAP } from "@/lib/security/theme-bootstrap.mjs";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import ModalBackdropDismiss from "@/components/ModalBackdropDismiss";
import CookieConsent from "@/components/consent/CookieConsent";
import DemoBadge from "@/components/DemoBadge";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A244B",
};

export const metadata: Metadata = {
  // ლინკის პრევიუს სურათს (app/opengraph-image.png) სრული მისამართი სჭირდება.
  metadataBase: new URL(process.env.APP_URL ?? "https://marteo.ge"),
  title: "Marteo",
  applicationName: "Marteo",
  description: "ბიზნესის მართვის თანამედროვე პლატფორმა",
  appleWebApp: {
    capable: true,
    title: "Marteo",
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    siteName: "Marteo",
    title: "Marteo",
    description: "ბიზნესის მართვის თანამედროვე პლატფორმა",
    locale: "ka_GE",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ka"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        {/* მთავარი სათაური (Bold) და ტექსტი (Regular) პირველივე ეკრანზე ჩანს - შრიფტი HTML-თან ერთად იწყებს ჩამოტვირთვას. */}
        <link rel="preload" href="/fonts/web/FiraGO-Regular-core.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/web/FiraGO-Bold-core.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_BOOTSTRAP,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ModalBackdropDismiss />
        {children}
        <DemoBadge />
        <CookieConsent />
      </body>
    </html>
  );
}