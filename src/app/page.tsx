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
  const { login, signInWithGoogle, isAuthenticated, isAuthLoading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');


  useEffect(() => {
    // Only redirect when loading is complete and user is authenticated.
    if (!isAuthLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isAuthLoading, router]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // This is a placeholder for real login. The demo buttons bypass this.
    console.log("Logging in with", email, password);
  }

  const handleDemoLogin = (role: UserRole) => {
    login(role);
  };

  if (isAuthLoading) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
            <p>Loading...</p>
        </div>
    )
  }

  // If loading is done and we are authenticated, this component might still be
  // visible for a fraction of a second before redirect. Show loading to prevent flash.
  if (isAuthenticated) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
            <p>Redirecting...</p>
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
          <form onSubmit={handleLogin}>
          <CardHeader className="text-center">
            <CardTitle className="font-headline text-2xl">
              Welcome to Tactical Testing
            </CardTitle>
            <CardDescription>
              Sign in to continue to your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <Button className="w-full" type="submit">
              Sign In
            </Button>
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  Or continue with
                </span>
              </div>
            </div>
            <Button variant="outline" className="w-full" type="button" onClick={signInWithGoogle}>
              <GoogleIcon />
              Sign in with Google
            </Button>
          </CardContent>
          </form>
          <CardFooter className="flex flex-col gap-4">
            <p className="text-xs text-muted-foreground">For demonstration:</p>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Student')}
              >
                Sign in as Student
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Educator')}
              >
                Sign in as Educator
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Admin')}
              >
                Sign in as Admin
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleDemoLogin('Super Admin')}
              >
                Sign in as Super Admin
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
