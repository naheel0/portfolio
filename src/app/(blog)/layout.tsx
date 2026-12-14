import { Barlow_Semi_Condensed, Martian_Mono } from "next/font/google";
import Footer from "@/components/Footer";

const barlow = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-barlow-semi",
  display: "swap",
});
const martian = Martian_Mono({ subsets: ["latin"], variable: "--font-martian", display: "swap" });

export default async function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${barlow.variable} ${martian.variable}`}>{children}<Footer /></div>
  );
}