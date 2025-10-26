
import type { User } from './types';

export const MOCK_USERS: User[] = [
  {
    id: 'mock-student-id',
    name: 'Demo Student',
    email: 'student@example.com',
    role: 'Student',
    status: 'pre-registered',
    avatar: '',
    accommodations: {
      timeMultiplier: 1,
      optionalScience: true,
      optionalWriting: true,
    },
  },
  {
    id: 'mock-educator-id',
    name: 'Demo Educator',
    email: 'educator@example.com',
    role: 'Educator',
    status: 'pre-registered',
    avatar: '',
    assignedStudentIds: ['mock-student-id'],
  },
  {
    id: 'mock-admin-id',
    name: 'Demo Admin',
    email: 'admin@example.com',
    role: 'Admin',
    status: 'pre-registered',
    avatar: '',
  },
  {
    id: 'mock-superadmin-id',
    name: 'Demo Super Admin',
    email: 'superadmin@example.com',
    role: 'Super Admin',
    status: 'pre-registered',
    avatar: '',
  },
];
