
import * as admin from 'firebase-admin';
import type { Invitation } from '@/app/lib/types';

function initializeAdmin() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  // Try automatic initialization for App Hosting
  try {
    console.log('Attempting automatic admin initialization...');
    admin.initializeApp();
    console.log('Firebase Admin SDK initialized automatically.');
    return admin.app();
  } catch (autoInitError) {
    console.warn('Automatic admin initialization failed:', (autoInitError as Error).message);
  }
  
  // Fallback to manual initialization for local development
  try {
    console.log('Attempting manual admin initialization...');
    const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (!serviceAccountString) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.');
    }
    
    const serviceAccount = JSON.parse(serviceAccountString);

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('Firebase Admin SDK initialized manually.');
    return admin.app();
  } catch (manualInitError) {
     console.error('CRITICAL: Firebase admin manual initialization failed.', manualInitError);
     // Re-throw to ensure the calling function knows initialization failed.
     throw new Error(`Failed to initialize Firebase Admin SDK: ${ (manualInitError as Error).message }`);
  }
}

export async function sendInvitation(invitation: Invitation, requestUrl: string): Promise<string> {
    const { name, email, role, accommodations, assignedStudentIds } = invitation;
    
    try {
        const app = initializeAdmin();
        const db = admin.firestore(app);

        // 1. Create the pre-registration document in the 'invitations' collection.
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
        
        // 2. Create the document in the 'mail' collection to trigger the email extension.
        const mailDoc = {
          to: [email],
          template: {
            name: 'invitation',
            data: {
              name,
              role,
              // Construct the base URL for the sign-in link
              signInLink: new URL('/', requestUrl).toString(),
            },
          },
        };

        console.log('Constructed mail document:', JSON.stringify(mailDoc, null, 2));

        const writeResult = await db.collection('mail').add(mailDoc);
        console.log(`Successfully added document to /mail collection with ID: ${writeResult.id}`);
        
        return writeResult.id;
    } catch (error) {
        console.error('Error in sendInvitation function:', error);
        // Throw the error so the API route can catch it and send a 500 response
        throw error;
    }
}
