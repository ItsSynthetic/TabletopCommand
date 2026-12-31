import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { AuthGate } from '@/components/AuthGate';
import { FloatingAiRulesWidget } from '@/components/FloatingAiRulesWidget';
import { SiteFooter } from '@/components/SiteFooter';
import { WorldAtmosphereBackdrop } from '@/components/WorldAtmosphereBackdrop';

export const metadata: Metadata = {
  title: 'Tabletop Command | Wargaming Companion, Rules Referee & Tournament Engine',
  description:
    'Multi-game tabletop wargaming companion, army builder, rules referee, and tournament engine for StarCraft: TMG, Warhammer 40,000, and more.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TabletopCmd',
  },
};

export const viewport: Viewport = {
  themeColor: '#101418',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="text-slate-100 antialiased selection:bg-amber-500 selection:text-black overflow-x-hidden relative">
        <WorldAtmosphereBackdrop />
        <Navbar />
        <main className="min-h-[calc(100vh-115px)] pb-12 relative z-10">
          <AuthGate>{children}</AuthGate>
        </main>
        <SiteFooter />
        <FloatingAiRulesWidget />
      </body>
    </html>
  );
}
