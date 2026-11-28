import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Finselor | Personal Finance Manager",
  description:
    "Track cash flow, manage savings goals, and review monthly investment allocations.",
  keywords: ["personal finance", "budgeting", "savings", "investment"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
