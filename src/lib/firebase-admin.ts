
import { initializeApp, getApps, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import type { Invitation } from '@/app/lib/types';

function initializeAdmin(): App {
  const apps = getApps();
  if (apps.length > 0) {
    return apps[0]!;
  }

  // Rely on Application Default Credentials for initialization.
  // The GOOGLE_CLOUD_PROJECT environment variable will be used automatically.
  const app = initializeApp();
  return app;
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
        
        // Construct the origin URL from the request URL
        const origin = new URL(requestUrl).origin;

        const mailDoc = {
          to: [email],
          message: {
            subject: 'You have been invited to Tactical Testing!',
            html: `
              <p>Hello ${name},</p>
              <p>You have been invited to join Tactical Testing as a <strong>${role}</strong>.</p>
              <p>Please click the link below to sign up and get started:</p>
              <a href="${origin}" target="_blank" rel="noopener noreferrer">Sign Up for Tactical Testing</a>
              <p>If you have any questions, please contact your administrator.</p>
              <p>Thanks,</p>
              <p>The Tactical Testing Team</p>
            `,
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
