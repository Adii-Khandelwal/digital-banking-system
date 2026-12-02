import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import NavPending from "@/components/NavPending";
import { SessionProvider } from "@/lib/session";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-sans", display: "swap" });
const display = Newsreader({ subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Passbook", template: "%s · Passbook" },
  description: "A demo bank: open an account, send money, add money with Razorpay test mode, and watch each transfer go through its safety check.",
  icons: { icon: "/icon.svg" },
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false }, // a local demo, not a public site
};

/** Browser bar colour: the --paper token in each theme. */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content", // the software keyboard shrinks the layout, so bottom-pinned things react to it
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3eb" },
    { media: "(prefers-color-scheme: dark)", color: "#041315" },
  ],
};

// Sets data-theme (and data-demo, for a tab that is in demo mode) before first paint, so there is no flash.
const THEME_SCRIPT = `try{var t=localStorage.getItem("passbook:theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{if(sessionStorage.getItem("passbook:demo")==="1")document.documentElement.setAttribute("data-demo","1")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-demo={process.env.NEXT_PUBLIC_DEMO === "true" ? "1" : undefined} className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <SessionProvider>
          <AppShell>{children}</AppShell>
          <NavPending />
        </SessionProvider>
      </body>
    </html>
  );
}
