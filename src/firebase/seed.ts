
process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';

import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

if (!getApps().length) {
  initializeApp({
    projectId: 'tactical-testing',
  });
}

const auth = getAuth();
const db = getFirestore();

const seedAuthAndFirestore = async () => {
  console.log('Starting to seed users and invitations...');

  // 1. Create Student
  let studentId = '';
  try {
    const studentData = {
      email: 'student@example.com',
      password: 'password',
      name: 'Demo Student',
      role: 'Student',
      accommodations: {
        timeMultiplier: 1.5,
        optionalScience: false,
        optionalWriting: true,
      },
    };
    const studentRecord = await auth.createUser({
      email: studentData.email,
      password: studentData.password,
      displayName: studentData.name,
    });
    studentId = studentRecord.uid;
    await auth.setCustomUserClaims(studentId, { role: studentData.role });

    const userDoc = { name: studentData.name, email: studentData.email, role: studentData.role, createdAt: new Date(), accommodations: studentData.accommodations };
    await db.collection('users').doc(studentId).set(userDoc);
    const invDoc = { ...userDoc, status: 'pre-registered' };
    await db.collection('invitations').doc(studentData.email).set(invDoc);

    console.log(`✅ Successfully seeded Student: ${studentData.email}`);
  } catch (error: any) {
    if (error.code === 'auth/email-already-exists') {
      const user = await auth.getUserByEmail('student@example.com');
      studentId = user.uid;
      console.warn(`⚠️  Student already exists, using existing UID: ${studentId}`);
    } else {
      console.error('❌ Error seeding student:', error);
    }
  }

  // 2. Create Educator (and assign student)
  try {
    const educatorData = {
      email: 'educator@example.com',
      password: 'password',
      name: 'Demo Educator',
      role: 'Educator',
      assignedStudentIds: studentId ? [studentId] : [],
    };
    const educatorRecord = await auth.createUser({
      email: educatorData.email,
      password: educatorData.password,
      displayName: educatorData.name,
    });
    const educatorId = educatorRecord.uid;
    await auth.setCustomUserClaims(educatorId, { role: educatorData.role });

    const userDoc = { name: educatorData.name, email: educatorData.email, role: educatorData.role, createdAt: new Date(), assignedStudentIds: educatorData.assignedStudentIds };
    await db.collection('users').doc(educatorId).set(userDoc);
    const invDoc = { ...userDoc, status: 'pre-registered' };
    await db.collection('invitations').doc(educatorData.email).set(invDoc);

    console.log(`✅ Successfully seeded Educator: ${educatorData.email}`);
  } catch (error: any) {
    if (error.code !== 'auth/email-already-exists') console.error('❌ Error seeding educator:', error);
    else console.warn('⚠️  Educator already exists.');
  }

  // 3. Create Admin & Super Admin
  const otherRoles = ['Admin', 'Super Admin'];
  for (const role of otherRoles) {
    try {
      const email = `${role.toLowerCase().replace(' ', '')}@example.com`;
      const userData = {
        email: email,
        password: 'password',
        name: `Demo ${role}`,
        role: role,
      };
      const userRecord = await auth.createUser({
        email: userData.email,
        password: userData.password,
        displayName: userData.name,
      });
      await auth.setCustomUserClaims(userRecord.uid, { role: userData.role });

      const userDoc = { name: userData.name, email: userData.email, role: userData.role, createdAt: new Date() };
      await db.collection('users').doc(userRecord.uid).set(userDoc);
      const invDoc = { ...userDoc, status: 'pre-registered' };
      await db.collection('invitations').doc(email).set(invDoc);
      console.log(`✅ Successfully seeded ${role}: ${email}`);
    } catch (error: any) {
      if (error.code !== 'auth/email-already-exists') console.error(`❌ Error seeding ${role}:`, error);
      else console.warn(`⚠️  ${role} already exists.`);
    }
  }

  console.log('\nSeeding process complete.');
};

seedAuthAndFirestore().catch(console.error);
