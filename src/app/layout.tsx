import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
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
export const metadata = {
  title: "RepGrid — Gym register",
  description: "Memberships, renewals and payments for independent gyms.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-IN"
      className={`${heading.variable} ${sans.variable} ${mono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
