import { type NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Invitation } from '@/app/lib/types';
import serviceAccount from '@/../service-account.json';

// Initialize Firebase Admin SDK if not already initialized
if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const db = getFirestore();

export async function POST(req: NextRequest) {
  try {
    // A real implementation would validate the user's session token to ensure
    // they are an Admin or Super Admin before proceeding.
    // For now, we trust the client-side checks for simplicity.
    const invitation = (await req.json()) as Invitation;
    const { email, name, role } = invitation;

    if (!email || !name || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: email, name, or role.' },
        { status: 400 }
      );
    }

    const signInLink = new URL(req.nextUrl.origin);
    signInLink.searchParams.set('email', email);

    // Create the mail document in the /mail collection.
    // The Trigger Email extension will pick this up and send the email.
    // We are adding a subject line to prevent emails from going to spam.
    await db.collection('mail').add({
      to: email,
      message: {
        subject: "You're invited to join Tactical Testing!",
      },
      template: {
        name: 'invitation',
        data: {
          ...invitation,
          signInLink: signInLink.toString(),
        },
      },
    });

    return NextResponse.json(
      { message: 'Invitation processing started.' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error in send-invitation route:', error);
    // Return a generic error to the client for security reasons.
    return NextResponse.json(
      { error: 'Internal Server Error.' },
      { status: 500 }
    );
  }
}
