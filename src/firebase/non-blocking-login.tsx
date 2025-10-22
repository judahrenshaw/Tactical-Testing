'use client';
import {
  Auth, // Import Auth type for type hinting
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  // Assume getAuth and app are initialized elsewhere
} from 'firebase/auth';

/** Initiate anonymous sign-in (non-blocking). */
export function initiateAnonymousSignIn(authInstance: Auth): void {
  // CRITICAL: Call signInAnonymously directly. Do NOT use 'await signInAnonymously(...)'.
  signInAnonymously(authInstance);
  // Code continues immediately. Auth state change is handled by onAuthStateChanged listener.
}

/** Initiate email/password sign-up (non-blocking). */
export function initiateEmailSignUp(authInstance: Auth, email: string, password: string): void {
  // CRITICAL: Call createUserWithEmailAndPassword directly. Do NOT use 'await createUserWithEmailAndPassword(...)'.
  createUserWithEmailAndPassword(authInstance, email, password);
  // Code continues immediately. Auth state change is handled by onAuthStateChanged listener.
}

/** 
 * Initiate email/password sign-in (non-blocking).
 * If the user does not exist, it creates a new user and then signs them in.
 */
export function initiateEmailSignIn(authInstance: Auth, email: string, password: string): void {
  signInWithEmailAndPassword(authInstance, email, password)
    .catch(error => {
      // If user not found, create the user, then sign in.
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        createUserWithEmailAndPassword(authInstance, email, password)
          .catch(creationError => {
            // Handle cases where even creation might fail (e.g. weak password), though unlikely with our fixed password.
            // For the demo, we can log this, but in a real app, you'd want more robust error UI.
            console.error("Failed to create user for demo login:", creationError);
          });
      } else {
        // For other errors (wrong password, etc.), log them.
        console.error("Sign-in error:", error);
      }
    });
}
