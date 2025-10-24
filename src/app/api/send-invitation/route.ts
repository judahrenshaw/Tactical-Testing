import { type NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Invitation } from '@/app/lib/types';

// Ensure you have your service account key in a secure location
// For this example, we'll use environment variables, but a secret manager is better.
const serviceAccount = JSON.parse(
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY as string
);

// Initialize Firebase Admin SDK if not already initialized
if (!getApps().length) {  
  initializeApp({
    credential: cert(serviceAccount)
  });
}

const db = getFirestore();

export async function POST(req: NextRequest) {
    try {
        // We will need to verify if the user sending this request is an Admin/Super Admin
        // For now, this is an open endpoint for simplicity of getting it working.
        // A real implementation would validate the user's session token.

        const invitation = await req.json() as Invitation;
        const { email, name, role } = invitation;

        if (!email || !name || !role) {
        return NextResponse.json({ error: 'Missing required fields: email, name, or role.' }, { status: 400 });
        }
        
        const signInLink = new URL(req.nextUrl.origin);
        signInLink.searchParams.set('email', email);


        // Create the mail document in the /mail collection
        await db.collection('mail').add({
            to: email,
            template: {
                name: 'invitation',
                data: {
                    name,
                    role,
                    signInLink: signInLink.toString(),
                },
            },
        });

        return NextResponse.json({ message: 'Invitation processing started.' }, { status: 200 });
    } catch (error) {
        console.error('Error in send-invitation route:', error);
        return NextResponse.json({ error: 'Internal Server Error.' }, { status: 500 });
    }
}
