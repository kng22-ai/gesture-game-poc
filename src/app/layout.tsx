import type { Metadata } from "next";
import { M_PLUS_Rounded_1c } from "next/font/google";
import "./globals.css";

const mPlusRounded1c = M_PLUS_Rounded_1c({
  weight: ["400", "500", "700", "800"],
  subsets: ["latin"],
  variable: "--font-m-plus-rounded-1c",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gesture Game PoC",
  description: "MediaPipe Task Vision Gesture Game",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${mPlusRounded1c.className} ${mPlusRounded1c.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
