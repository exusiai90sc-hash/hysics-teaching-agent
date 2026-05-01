import "./globals.css";

export const metadata = {
  title: "物理备课助教 - 课堂提问设计工作流",
  description: "基于AI的高中物理课堂提问设计工作流系统，帮助教师设计有深度、有层次的课堂微提问",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
