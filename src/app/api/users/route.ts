
import { NextResponse } from 'next/server';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Initialize Firebase Admin SDK
// The SDK will automatically detect the environment's default credentials.
if (!getApps().length) {
  initializeApp();
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate the request: Check for a valid Firebase ID token.
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return new NextResponse('Missing or invalid authorization token', { status: 401 });
    }
    const idToken = authorization.split('Bearer ')[1];
    const decodedToken = await getAuth().verifyIdToken(idToken);

    // 2. Authorize the user: Check if the user has the 'Super Admin' role.
    if (decodedToken.role !== 'Super Admin') {
      return new NextResponse('Insufficient permissions', { status: 403 });
    }

    // 3. Get user data from the request body.
    const { email, password, role, name } = await request.json();
    if (!email || !password || !role || !name) {
      return new NextResponse('Missing required fields: email, password, role, name', { status: 400 });
    }

    // 4. Create the new user in Firebase Authentication.
    const userRecord = await getAuth().createUser({
      email,
      password,
      displayName: name,
    });

    // 5. Set the custom role claim for the new user.
    await getAuth().setCustomUserClaims(userRecord.uid, { role });
    
    // Optional: Create a user profile document in Firestore
    // This is good practice to store additional, non-auth-related user data.
    // const db = getFirestore();
    // await db.collection('users').doc(userRecord.uid).set({
    //   name,
    //   email,
    //   role,
    //   createdAt: new Date(),
    // });

    return NextResponse.json({
      message: `Successfully created user ${email} with role ${role}`,
      uid: userRecord.uid,
    }, { status: 201 });

  } catch (error: any) {
    console.error('Error creating user:', error);
    if (error.code === 'auth/email-already-exists') {
      return new NextResponse('A user with this email already exists.', { status: 409 });
    }
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
