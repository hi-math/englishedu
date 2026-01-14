import "./globals.css"; // 있어야 함

export const metadata = { title: "영어 기능 평가",
                          icons: {
    icon: "/favicon.png", // public/ 경로 기준
  },
 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-gray-100">
        {children}
      </body>
    </html>
  );
}
