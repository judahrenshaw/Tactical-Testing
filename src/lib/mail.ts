
import { Firestore, collection, addDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

interface MailData {
    to: string;
    template: {
        name: string;
        data: Record<string, any>;
    };
}

/**
 * Creates a new email document in the 'mail' collection.
 * This function does not await the write, allowing for a non-blocking operation.
 * The Trigger Email extension will process this document.
 * 
 * @param firestore - The Firestore instance.
 * @param data - The data for the email document.
 */
export function createMail(firestore: Firestore, data: MailData): void {
    const mailCollection = collection(firestore, 'mail');
    
    addDoc(mailCollection, data).catch(serverError => {
        const permissionError = new FirestorePermissionError({
            path: mailCollection.path,
            operation: 'create',
            requestResourceData: data,
        });
        // Emit the contextual error instead of logging to console
        errorEmitter.emit('permission-error', permissionError);
    });
}
