// Use CommonJS imports
const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// --- CONFIGURATION ---
// TODO: Replace with the actual UID of the user you want to make an admin.
const uid = 'KzQhtx3VQVT9sqlMRWcZnRzNrtv2'; 

// TODO: Replace with the role you want to assign.
const roleToSet = 'Super Admin'; // Can be 'Super Admin', 'Admin', 'Educator', etc.

// --- SCRIPT LOGIC ---

// Load the service account key from a local file.
// Ensure the path is correct.
const serviceAccountPath = path.resolve(__dirname, './service-account.json');
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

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
