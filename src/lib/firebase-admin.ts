
import * as admin from 'firebase-admin';
import type { Invitation } from '@/app/lib/types';

function initializeAdmin() {
  console.log("Attempting to initialize Firebase Admin SDK...");
  
  if (admin.apps.length > 0) {
    console.log("Firebase Admin SDK already initialized.");
    return admin.app();
  }

  try {
    // When deployed to App Hosting, these variables are set automatically.
    // For local development, they are read from .env.local.
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    };

    if (!serviceAccount.projectId || !serviceAccount.privateKey || !serviceAccount.clientEmail) {
      throw new Error('Firebase service account environment variables are not set.');
    }
    
    console.log("Initializing with service account from environment variables...");
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
    });
    
    console.log("Firebase Admin SDK initialized successfully.");
    return admin.app();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    console.error('CRITICAL: Firebase admin initialization failed.', errorMessage);
    throw new Error(`Failed to initialize Firebase Admin SDK: ${errorMessage}`);
  }
}

export async function sendInvitation(invitation: Invitation, requestUrl: string): Promise<string> {
    const { name, email, role, accommodations, assignedStudentIds } = invitation;
    
    try {
        const app = initializeAdmin();
        const db = admin.firestore(app);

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
        
        const mailDoc = {
          to: [email],
          template: {
            name: 'invitation',
            data: {
              name,
              role,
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
        throw error;
    }
}
