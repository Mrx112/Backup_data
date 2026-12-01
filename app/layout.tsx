import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monitoring Backup Data Pasien",
  description:
    "Dashboard monitoring backup data aplikasi FPOS SALON (database dbsalon). Menampilkan status backup, lokasi file, dan panduan import/convert ke Excel.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}