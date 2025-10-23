// Use ES module imports
import admin from 'firebase-admin';
import { readFile } from 'fs/promises';

// --- CONFIGURATION ---
// TODO: Replace with the actual UID of the user you want to make an admin.
const uid = 'REPLACE_WITH_USER_ID'; 

// TODO: Replace with the role you want to assign.
const roleToSet = 'Super Admin'; // Can be 'Super Admin', 'Admin', 'Educator', etc.

// --- SCRIPT LOGIC ---

// Load the service account key from a local file.
// Ensure the path is correct.
const serviceAccount = JSON.parse(
  await readFile(new URL('./service-account.json', import.meta.url))
);

// Initialize the Firebase Admin SDK.
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

console.log(`Setting custom claim for user: ${uid}...`);

// Set the custom claim for the user.
admin.auth().setCustomUserClaims(uid, { role: roleToSet })
  .then(() => {
    console.log(`Successfully set role '${roleToSet}' for user ${uid}`);
    console.log('Please have the user sign out and sign back in for the changes to take effect.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error setting custom user claims:', error);
    process.exit(1);
  });
