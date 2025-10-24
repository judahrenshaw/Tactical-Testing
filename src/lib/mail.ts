
import { Firestore, collection, addDoc } from 'firebase/firestore';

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
    
    addDoc(mailCollection, data).catch(error => {
        // In a real app, you'd want more robust error handling.
        // For this context, we will log to the console.
        // A global error emitter could also be used here.
        console.error("Error creating mail document:", error);
    });
}
