import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../contexts/AuthContext";
import { API_CONFIG } from "../lib/config";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Admin Portal (Connect) - Dashboard",
  description: "Professional admin dashboard for managing your platform",
};

// The panel's host sends no such headers, so the page carries its own rules:
// data goes only to our server and to Google Drive (large uploads), and nothing
// may be loaded as a script from elsewhere. Next needs its inline scripts.
const PAGE_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https: data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${new URL(API_CONFIG.BASE_URL).origin} https://www.googleapis.com`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

// Shown inside another site's frame, its buttons could be pressed by trickery.
const NOT_IN_A_FRAME = "if(self!==top)document.documentElement.style.display='none'";

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {process.env.NODE_ENV === "production" && (
          <meta httpEquiv="Content-Security-Policy" content={PAGE_POLICY} />
        )}
        <script dangerouslySetInnerHTML={{ __html: NOT_IN_A_FRAME }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
