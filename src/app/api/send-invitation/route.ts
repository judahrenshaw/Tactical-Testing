
import { type NextRequest, NextResponse } from 'next/server';
import type { Invitation } from '@/app/lib/types';
import { sendInvitation } from '@/lib/firebase-admin';

export async function POST(request: NextRequest) {
  console.log('/api/send-invitation endpoint hit.');

  try {
    const invitation = (await request.json()) as Invitation;
    console.log('Received invitation data:', invitation);

    if (!invitation.email || !invitation.name || !invitation.role) {
      console.error('Validation failed: Missing required fields.');
      return NextResponse.json({ error: 'Missing required fields: email, name, and role.' }, { status: 400 });
    }
    
    // Call the server-side function to handle Firestore writes
    const mailDocId = await sendInvitation(invitation, request.url);

    return NextResponse.json({ message: 'Invitation queued successfully.', mailDocId: mailDocId });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown server error occurred.';
    console.error('Error in /api/send-invitation:', errorMessage);
    // The error from sendInvitation might contain more specific details
    return NextResponse.json({ error: `Server error: ${errorMessage}` }, { status: 500 });
  }
}
