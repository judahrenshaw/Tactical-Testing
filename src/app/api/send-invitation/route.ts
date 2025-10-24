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

    // This is the document that will be added to the /mail collection
    // to trigger the email extension.
    const mailDoc = {
      to: [email], // IMPORTANT: 'to' must be an array
      template: {
        name: 'invitation', // The ID of your template document in Firestore
        data: {
          name,
          role,
          // The sign-in link can be constructed on the server
          signInLink: new URL('/', request.url).toString(),
        },
      },
    };

    // Add the document to the 'mail' collection
    await db.collection('mail').add(mailDoc);

    // Also, create a pre-registered user document.
    // This allows us to store role and other info before the user signs up.
    // The user's UID will be added upon their first login.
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
    
    // We will use the email as a temporary ID for the user document
    // This will be updated with the real UID upon user's first sign-up.
    // This requires a separate Cloud Function to handle the user creation logic.
    await db.collection('users').doc(email.replace(/[^a-zA-Z0-9]/g, '_')).set(invitationData, { merge: true });


    return NextResponse.json({ message: 'Invitation sent successfully and user pre-registered.' });
  } catch (error) {
    console.error('Error in send-invitation API:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown server error occurred.';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
