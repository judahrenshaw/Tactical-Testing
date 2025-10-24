'use client';
import { collection, addDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import type { Invitation } from './types';
import { getFunctions, httpsCallable } from 'firebase/functions';


// This function is not a hook, so we can't use useFirestore here.
// Instead, we would need to pass the firestore instance to it.
// However, the logic has been moved inside the `addUser` callback in the useUsers hook,
// which is a more appropriate place for it.

export function sendInvitationEmail(invitation: Invitation) {
    const firestore = useFirestore();
    if (!firestore) {
        console.error("Firestore is not initialized. Cannot send email.");
        return;
    }

    const mailCollection = collection(firestore, 'mail');
    
    // The link the user will click in the email.
    // In a real app, this should point to your production URL.
    const signInLink = window.location.origin;

    addDoc(mailCollection, {
        to: invitation.email,
        template: {
            name: 'invitation',
            data: {
                name: invitation.name,
                role: invitation.role,
                signInLink: signInLink,
            },
        },
    }).catch(error => {
        console.error("Could not add document to mail collection", error);
        // We are not emitting a permission error here as it's a client-side operation
        // that relies on an extension. The console error is sufficient for debugging.
    });
}
