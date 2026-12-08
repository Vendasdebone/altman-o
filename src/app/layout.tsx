import type { Metadata, Viewport } from "next"
import { Inter, Fraunces } from "next/font/google"
import "./globals.css"
import { Providers } from "./providers"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap", weight: ["400", "500", "600"] })
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["400", "500", "600"] })

export const metadata: Metadata = { title: { default: "MINHA MARCA | Bonés Premium R$ 49,99", template: "%s | MINHA MARCA" }, description: "Bonés de algodão premium, diversos modelos e cores. Frete grátis acima de R$ 199,90. Troca grátis em 30 dias.", openGraph: { type: "website", locale: "pt_BR", siteName: "MINHA MARCA" } }
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#FFFFFF" }], width: "device-width", initialScale: 1, maximumScale: 5 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${fraunces.variable}`}>
      <head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /></head>
      <body className="font-sans antialiased">
        <div className="custom-cursor" id="customCursor" aria-hidden="true"><span className="cursor-dot"></span><span className="cursor-ring"></span></div>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
