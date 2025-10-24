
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
    
    const htmlBody = getInvitationEmailHtml(emailData);

    // This structure uses the template system but provides all data directly,
    // which is what the backend function is expecting.
    await db.collection('mail').add({
      to: email,
      template: {
        name: 'invitation', // Keep the template name for the backend trigger
        data: {
          ...emailData,
          subject: "You're invited to join Tactical Testing!", // Pass subject in data
          html: htmlBody, // Pass full HTML content in data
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
