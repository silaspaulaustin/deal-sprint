import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/icon.svg" },
  title: { default: "Deal Sprint", template: "%s | Deal Sprint" },
  description: "Forty investment opportunities a week. Ten minutes to screen them. Three to look into.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {process.env.NEXT_PUBLIC_DEMO === "1" && (
          <p className="bg-amber-tint px-4 py-1 text-center text-sm text-amber">Demo mode on this computer. All listings are invented.</p>
        )}
        {children}
      </body>
    </html>
  );
}
