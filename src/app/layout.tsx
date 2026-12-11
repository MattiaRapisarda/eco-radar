import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter, Space_Mono } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const spaceMono = Space_Mono({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Eco-Radar | Esplora, Scansiona, Ripulisci',
  description: 'Mappa i rifiuti con l’AI, completa l’Eco-Dex di 100 specie e organizza Clean Raid.',
};

export const viewport: Viewport = {
  themeColor: '#0B1310',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="it" className={`${spaceGrotesk.variable} ${inter.variable} ${spaceMono.variable}`}>
      <body className="bg-[#0B1310] text-[#F0FDF4] font-[family-name:var(--font-inter)] antialiased selection:bg-[#00E676] selection:text-[#0B1310]">
        {children}
      </body>
    </html>
  );
}