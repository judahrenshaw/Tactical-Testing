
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
  } catch (error) {
    console.error('Firebase admin initialization error', error);
  }
}

const db = admin.firestore();

export async function POST(request: NextRequest) {
  try {
    const { name, email, role, accommodations, assignedStudentIds } = (await request.json()) as Invitation;

    if (!email || !name || !role) {
      return NextResponse.json({ error: 'Missing required fields: email, name, and role.' }, { status: 400 });
    }

    // This is the correct document structure for triggering a templated email.
    // 'to' is an array, and it uses the 'template' object.
    const mailDoc = {
      to: [email], // CORRECT: 'to' must be an array.
      template: {
        name: 'invitation', // The ID of your template document in Firestore.
        data: {
          name,
          role,
          // Construct the sign-in link on the server.
          signInLink: new URL('/', request.url).toString(),
        },
      },
    };

    // Add the document to the 'mail' collection to trigger the extension.
    await db.collection('mail').add(mailDoc);
    
    // Also, create a pre-registered user document in the 'invitations' collection.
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
    
    // Use the user's email as the document ID in the 'invitations' collection for tracking.
    // This will be updated with the real UID upon user's first sign-up.
    await db.collection('invitations').doc(email).set(invitationData, { merge: true });


    return NextResponse.json({ message: 'Invitation sent successfully and user pre-registered.' });
  } catch (error) {
    console.error('Error in send-invitation API:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown server error occurred.';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
