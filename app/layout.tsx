import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Medar | Medical study space", description: "Lectures, notes, and review in one private study space.", icons: { icon: "/favicon.svg" } };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en" dir="ltr"><body>{children}</body></html>; }
