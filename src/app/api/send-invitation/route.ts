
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
    signInLink.searchParams.set('email', email);

    const emailData = {
      ...invitation,
      signInLink: signInLink.toString(),
    };

    // The backend function is expecting the subject and html to be inside the template data.
    await db.collection('mail').add({
      to: email,
      template: {
        name: 'invitation', // Keep the template name as the backend function may use it
        data: {
          subject: "You're invited to join Tactical Testing!",
          html: getInvitationEmailHtml(emailData),
          ...emailData, // Include other data in case the template uses it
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
