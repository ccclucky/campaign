import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "跨平台广告批量创建工作台 · Bulk Ad Creator",
  description: "面向投放优化师的跨平台广告批量创建、三层组合编译与预览分发工作台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
