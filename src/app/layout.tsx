import type { Metadata, Viewport } from "next";
import {
  Archivo,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import { PwaRegister } from "./pwa-register";
const heading = Archivo({ subsets: ["latin"], variable: "--archivo" });
const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--plex",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--digits",
});
const tagline = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--tagline",
});
export const viewport: Viewport = {
  themeColor: "#fffefa",
};
export const metadata: Metadata = {
  title: "RepGrid — Gym register",
  description: "Memberships, renewals and payments for independent gyms.",
  applicationName: "RepGrid",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RepGrid",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-IN"
      className={`${heading.variable} ${sans.variable} ${mono.variable} ${tagline.variable}`}
    >
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
