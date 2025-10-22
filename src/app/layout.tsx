import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/contexts/auth-context';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { TestAttemptsProvider } from '@/hooks/use-test-attempts';
import { UsersProvider } from '@/hooks/use-users';
import { FirebaseClientProvider } from '@/firebase';
import Script from 'next/script';

export const metadata: Metadata = {
  title: 'Tactical Testing',
  description: 'Personalized test preparation platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className={cn(
          'min-h-screen bg-background font-body antialiased'
        )}
      >
        <Script src="https://www.desmos.com/api/v1.11/calculator.js?apiKey=6a795c0a77cf41d7ae06d3184b721ab5" strategy="afterInteractive" />
        <FirebaseClientProvider>
          <AuthProvider>
            <UsersProvider>
              <TestAttemptsProvider>
                {children}
                <Toaster />
              </TestAttemptsProvider>
            </UsersProvider>
          </AuthProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
