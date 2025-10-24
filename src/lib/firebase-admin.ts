
import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import type { Invitation } from '@/app/lib/types';
import serviceAccount from '../../service-account.json';

function initializeAdmin(): App {
  console.log("Attempting to initialize Firebase Admin SDK...");
  
  const apps = getApps();
  if (apps.length > 0) {
    console.log("Firebase Admin SDK already initialized.");
    return apps[0]!;
  }

  try {
    console.log("Initializing with imported service account file...");
    const app = initializeApp({
      credential: cert(serviceAccount as any),
    });
    
    console.log("Firebase Admin SDK initialized successfully.");
    return app;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    console.error('CRITICAL: Firebase admin initialization failed.', errorMessage);
    throw new Error(`Failed to initialize Firebase Admin SDK: ${errorMessage}`);
  }
}

export async function sendInvitation(invitation: Invitation, requestUrl: string): Promise<string> {
    const { name, email, role, accommodations, assignedStudentIds } = invitation;
    
    console.log(`[sendInvitation] Function started for ${email}.`);

    try {
        const app = initializeAdmin();
        const db = getFirestore(app);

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
        console.log(`[sendInvitation] Successfully created/updated pre-registration document in /invitations for ${email}`);
        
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

        console.log('[sendInvitation] Constructed mail document:', JSON.stringify(mailDoc, null, 2));

        const writeResult = await db.collection('mail').add(mailDoc);
        console.log(`[sendInvitation] Successfully added document to /mail collection with ID: ${writeResult.id}`);
        
        return writeResult.id;
    } catch (error) {
        console.error('[sendInvitation] Error during execution:', error);
        throw error;
    }
}
