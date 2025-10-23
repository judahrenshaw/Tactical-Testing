'use client';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, type UserRole } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/logo';
import { getAuth, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';

function GoogleIcon() {
  return (
    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <title>Google</title>
      <path
        fill="currentColor"
        d="M12.48 10.92v3.28h7.84c-.24 1.84-.85 3.18-1.73 4.1-1.02 1.02-2.62 1.62-4.55 1.62-3.87 0-7-3.13-7-7s3.13-7 7-7c2.18 0 3.54.88 4.38 1.68l2.54-2.54C18.27 2.13 15.82 1 12.48 1 7.1 1 3.08 5.1 3.08 10.5S7.1 20 12.48 20c2.9 0 5.25-.96 7-2.92 1.87-2.06 2.54-5.02 2.54-7.64v-.4h-9.56Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const { login, signInWithGoogle, isAuthenticated, isAuthLoading, user } = useAuth();
  const router = useRouter();


  useEffect(() => {
    // Only redirect when loading is complete and user is authenticated.
    if (!isAuthLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isAuthLoading, router]);

  const handleDemoLogin = async (role: UserRole) => {
    await login(role);
    // The useEffect above will handle the redirect
  };

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
  };

  const handleDirectSignIn = () => {
    console.log('Direct Sign-in Test button clicked.');
    try {
      const auth = getAuth();
      const provider = new GoogleAuthProvider();
      console.log('Calling signInWithPopup directly...');
      signInWithPopup(auth, provider)
        .then((result) => {
          console.log('Direct Sign-in SUCCEEDED:', result);
        })
        .catch((error) => {
          console.error('Direct Sign-in FAILED:', error.code, error.message);
        });
    } catch (error) {
      console.error('Direct Sign-in threw an exception:', error);
    }
  };


  if (isAuthLoading && !isAuthenticated) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
            <p>Loading...</p>
        </div>
    )
  }

  // If already authenticated, show a personalized loading message.
  if (isAuthenticated) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
            <p>Redirecting to your dashboard...</p>
        </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card className="shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="font-headline text-2xl">
              Welcome to Tactical Testing
            </CardTitle>
            <CardDescription>
              Sign in to continue to your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button variant="outline" className="w-full" type="button" onClick={handleGoogleSignIn}>
              <GoogleIcon />
              Sign in with Google
            </Button>
            <Button variant="destructive" className="w-full" type="button" onClick={handleDirectSignIn}>
              Direct Sign-in Test
            </Button>
          </CardContent>
          <CardFooter className="flex flex-col gap-4">
            <p className="text-xs text-muted-foreground">For demonstration purposes, you can preview the UI for different roles:</p>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Student')}
                disabled={isAuthLoading}
              >
                View as Student
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Educator')}
                disabled={isAuthLoading}
              >
                View as Educator
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Admin')}
                disabled={isAuthLoading}
              >
                View as Admin
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Super Admin')}
                disabled={isAuthLoading}
              >
                View as Super Admin
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
