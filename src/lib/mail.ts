
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { collection, Firestore } from 'firebase/firestore';
import type { UserRole } from './types';

interface InvitationEmailData {
    email: string;
    name: string;
    role: UserRole;
    signInLink: string;
}

/**
 * Creates a document in the `/mail` collection to trigger an email send
 * via the "Trigger Email" Firebase Extension.
 *
 * @param firestore The Firestore instance.
 * @param data The data for the invitation email.
 */
export function sendInvitationEmail(firestore: Firestore, data: InvitationEmailData) {
    const mailCollection = collection(firestore, 'mail');

    addDocumentNonBlocking(mailCollection, {
        to: data.email,
        template: {
            name: 'invitation', // Corresponds to the template name in the extension config
            data: {
                name: data.name,
                role: data.role,
                signInLink: data.signInLink,
            },
        },
    });
}
