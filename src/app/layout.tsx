import type { Metadata, Viewport } from 'next';
import { Source_Sans_3 } from 'next/font/google';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Providers } from '@/components/Providers';
import './globals.css';

const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  display: 'swap',
  variable: '--font-source-sans',
});

export const metadata: Metadata = {
  title: { default: 'MobSquad Move', template: '%s · MobSquad Move' },
  description:
    "One live view of every engineer's move to Canada: permit windows against US visa expiry, every step, and what's next. Concept with sample data.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#57257D' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA" className={sourceSans.variable}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Providers>
          <Header />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
