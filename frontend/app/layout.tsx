import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import NavPending from "@/components/NavPending";
import { SessionProvider } from "@/lib/session";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans" });
const display = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--font-display" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  title: { default: "Passbook", template: "%s · Passbook" },
  description: "A demo bank: open an account, send money, add money with Razorpay test mode, and watch each transfer go through its safety check.",
  icons: { icon: "/icon.svg" },
  robots: { index: false, follow: false }, // a local demo, not a public site
};

/** Browser bar colour: the --bg token in each theme. */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content", // the software keyboard shrinks the layout, so bottom-pinned things react to it
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1113" },
  ],
};

// Sets data-theme before first paint from the saved choice, so there is no flash.
const THEME_SCRIPT = `try{var t=localStorage.getItem("passbook:theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable}`} suppressHydrationWarning>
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
