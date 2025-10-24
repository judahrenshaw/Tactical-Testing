
import { type NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import type { Invitation } from '@/app/lib/types';
import serviceAccount from '../../../../service-account.json';

// Initialize Firebase Admin SDK if not already initialized
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('Firebase Admin SDK initialized successfully.');
  } catch (error) {
    console.error('Firebase admin initialization error', error);
  }
}

const db = admin.firestore();

export async function POST(request: NextRequest) {
  console.log('/api/send-invitation endpoint hit.');

  try {
    const invitation = (await request.json()) as Invitation;
    console.log('Received invitation data:', invitation);

    const { name, email, role, accommodations, assignedStudentIds } = invitation;

    if (!email || !name || !role) {
      console.error('Validation failed: Missing required fields.');
      return NextResponse.json({ error: 'Missing required fields: email, name, and role.' }, { status: 400 });
    }
    
    const mailDoc = {
      to: [email],
      template: {
        name: 'invitation',
        data: {
          name,
          role,
          signInLink: new URL('/', request.url).toString(),
        },
      },
    };

    console.log('Constructed mail document:', JSON.stringify(mailDoc, null, 2));

    const writeResult = await db.collection('mail').add(mailDoc);
    console.log(`Successfully added document to /mail collection with ID: ${writeResult.id}`);
    
    // Create the pre-registered user document in the 'invitations' collection.
    // This allows us to store role and other info before the user signs up.
    const invitationData: Partial<Invitation> & { status: string } = {
      name,
      email,
      role,
      status: 'pre-registered',
    };

    if (role === 'Student' && accommodations) {
      invitationData.accommodations = accommodations;
    }
    if (role === 'Educator' && assignedStudentIds) {
      invitationData.assignedStudentIds = assignedStudentIds;
    }
    
    await db.collection('invitations').doc(email).set(invitationData, { merge: true });
    console.log(`Successfully created/updated pre-registration document in /invitations for ${email}`);


    return NextResponse.json({ message: 'Invitation queued successfully.', mailDocId: writeResult.id });
  } catch (error) {
    console.error('Error in /api/send-invitation:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown server error occurred.';
    return NextResponse.json({ error: `Server error: ${errorMessage}` }, { status: 500 });
  }
}
