import type { Metadata } from "next";
export const metadata: Metadata = { title: "EasyApartment", description: "ระบบจัดการอพาร์ตเมนต์สำหรับผู้ดูแลและผู้เช่า" };
import "../styles/globals.css"
import { AuthProvider } from "@/context/AuthContext"
import { connection } from "next/server"

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Render per request so each page gets the CSP nonce from src/proxy.ts.
  await connection()
  // color-scheme comes from globals.css: inline style attributes are blocked by the CSP.
  return (
    <html lang="th" data-theme="light">
      <body>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}