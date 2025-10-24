
import { type NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Invitation } from '@/app/lib/types';
import serviceAccount from '@/../service-account.json';
import { getInvitationEmailHtml } from '@/lib/email-templates';

// Initialize Firebase Admin SDK if not already initialized
if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const db = getFirestore();

export async function POST(req: NextRequest) {
  try {
    const invitation = (await req.json()) as Invitation;
    const { email, name, role } = invitation;

    if (!email || !name || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: email, name, or role.' },
        { status: 400 }
      );
    }

    const signInLink = new URL(req.nextUrl.origin);

    // This creates the mail document precisely as specified in the Trigger Email extension documentation.
    await db.collection('mail').add({
      to: [email], // 'to' must be an array as per extension docs
      message: {
        subject: `You're invited to join Tactical Testing!`,
        html: getInvitationEmailHtml({
            name,
            role,
            signInLink: signInLink.toString(),
        }),
      },
    });

    return NextResponse.json(
      { message: 'Invitation sent successfully.' },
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
