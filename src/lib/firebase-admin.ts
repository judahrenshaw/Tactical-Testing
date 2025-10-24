
import * as admin from 'firebase-admin';
import type { Invitation } from '@/app/lib/types';
import serviceAccount from '../../service-account.json';

function initializeAdmin() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  // In this environment, we will always use the service account file.
  // The automatic initialization is less predictable in some dev environments.
  try {
    const credential = admin.credential.cert(serviceAccount as admin.ServiceAccount);
    admin.initializeApp({ credential });
    return admin.app();
  } catch (error) {
     console.error('CRITICAL: Firebase admin initialization failed.', error);
     // Re-throw to ensure the calling function knows initialization failed.
     throw new Error(`Failed to initialize Firebase Admin SDK: ${ (error as Error).message }`);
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
