import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TaskFlow Enterprise | Team Project & Task Management",
  description:
    "Enterprise Team Project & Task Management System with RBAC, Kanban Workflows, and Secure Attachments.",
  icons: {
    icon: "/assets/Logo TaskFlow.jpeg",
    apple: "/assets/Logo TaskFlow.jpeg",
  },
  openGraph: {
    title: "TaskFlow Enterprise | Team Project & Task Management",
    description:
      "Enterprise Team Project & Task Management System with RBAC, Kanban Workflows, and Secure Attachments.",
    images: ["/assets/Logo TaskFlow.jpeg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
