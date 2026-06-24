import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Free QR Code Generator | Built by Piyush Kumar',
  description: 'Generate QR codes instantly for URLs, text, email and phone numbers.',
  keywords: ['QR code generator', 'free QR code', 'Next.js QR generator'],
  openGraph: {
    title: 'Free QR Code Generator | Built by Piyush Kumar',
    description: 'Generate QR codes instantly for URLs, text, email and phone numbers.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
