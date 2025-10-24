
import { type NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import type { Invitation } from '@/app/lib/types';

// Initialize Firebase Admin SDK if not already initialized
if (!admin.apps.length) {
  console.log('No active Firebase Admin SDK instance found. Attempting to initialize...');
  try {
    // When running on Firebase App Hosting, the Admin SDK is automatically initialized.
    // In other environments, it falls back to using the environment variables.
    console.log('Attempting automatic initialization (recommended for App Hosting)...');
    admin.initializeApp();
    console.log('Firebase Admin SDK initialized successfully (automatic).');
  } catch (e) {
    console.warn('Automatic SDK initialization failed, trying manual initialization with environment variables.');
    try {
      const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
      if (!serviceAccountString) {
        console.error('Manual initialization failed: FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set or not accessible in this environment.');
        throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.");
      }
      console.log('Found FIREBASE_SERVICE_ACCOUNT_KEY environment variable.');
      
      let serviceAccount;
      try {
        serviceAccount = JSON.parse(serviceAccountString);
        console.log('Successfully parsed service account string into JSON.');
      } catch (parseError) {
        console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY. It may not be a valid JSON string.', parseError);
        throw new Error('Failed to parse service account credentials.');
      }

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
       console.log('Firebase Admin SDK initialized successfully (manual).');
    } catch (error) {
       console.error('CRITICAL: Firebase admin manual initialization failed.', error);
       // This is a critical error, we'll re-throw to ensure it's visible in logs.
       throw new Error(`Failed to initialize Firebase Admin SDK: ${ (error as Error).message }`);
    }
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
    
    // Create the pre-registered user document in the 'invitations' collection.
    // This allows us to store role and other info before the user signs up.
    // The create-user function will use this on first login.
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
    
    // This will trigger the Trigger Email extension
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


    return NextResponse.json({ message: 'Invitation queued successfully.', mailDocId: writeResult.id });
  } catch (error) {
    console.error('Error in /api/send-invitation:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown server error occurred.';
    return NextResponse.json({ error: `Server error: ${errorMessage}` }, { status: 500 });
  }
}
