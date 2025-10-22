
import type {
  Admin,
  Educator,
  Student,
  Test,
  User,
  ScoreProgressData,
  StudentAnalytics,
  TestSection,
} from './types';

export const mockStudents: Student[] = [
  {
    id: 'stu_1029',
    name: 'Emily White',
    email: 'emily.white@example.com',
    role: 'Student',
    avatar: 'https://picsum.photos/seed/1/100/100',
    accommodations: {
      timeMultiplier: 1.5,
      optionalScience: false,
      optionalWriting: true,
    },
  },
  {
    id: 'stu_1030',
    name: 'John Doe',
    email: 'john.doe@example.com',
    role: 'Student',
    avatar: 'https://picsum.photos/seed/2/100/100',
    accommodations: {
      timeMultiplier: 1.0,
      optionalScience: false,
      optionalWriting: false,
    },
  },
  {
    id: 'stu_1031',
    name: 'Jane Smith',
    email: 'jane.smith@example.com',
    role: 'Student',
    avatar: 'https://picsum.photos/seed/3/100/100',
    accommodations: {
      timeMultiplier: 2.0,
      optionalScience: true,
      optionalWriting: true,
    },
  },
];

export const mockEducators: Educator[] = [
  {
    id: 'edu_300001',
    name: 'David Smith',
    email: 'david.smith@example.com',
    role: 'Educator',
    avatar: 'https://picsum.photos/seed/4/100/100',
    assignedStudentIds: ['stu_1029', 'stu_1030'],
  },
  {
    id: 'edu_300002',
    name: 'Laura Chen',
    email: 'laura.chen@example.com',
    role: 'Educator',
    avatar: 'https://picsum.photos/seed/5/100/100',
    assignedStudentIds: ['stu_1031'],
  },
];

export const mockAdmins: Admin[] = [
  {
    id: 'admin_1',
    name: 'Maria Garcia',
    email: 'maria.garcia@example.com',
    role: 'Admin',
    avatar: 'https://picsum.photos/seed/6/100/100',
  },
  {
    id: 'sadmin_1',
    name: 'Alex Johnson',
    email: 'alex.johnson@example.com',
    role: 'Super Admin',
    avatar: 'https://picsum.photos/seed/7/100/100',
  },
];

export const mockUsers: User[] = [
  ...mockStudents,
  ...mockEducators,
  ...mockAdmins,
];

export const mockTests: Test[] = [
  {
    id: 'test_1',
    bookId: '25-26_OG',
    testNumber: 1,
    version: '0.0.1',
    title: 'Official ACT Prep Guide 2025-2026',
    sections: ['English', 'Math', 'Reading', 'Science'],
    importedBy: 'super_admin_001',
    importedAt: '2025-10-21T14:00:00Z',
  },
  {
    id: 'test_2',
    bookId: '24-25_OG',
    testNumber: 2,
    version: '1.0.2',
    title: 'Official ACT Prep Guide 2024-2025',
    sections: ['English', 'Math', 'Reading', 'Science', 'Writing'],
    importedBy: 'super_admin_001',
    importedAt: '2024-08-15T11:00:00Z',
  },
  {
    id: 'test_3',
    bookId: 'Practice Tests Vol 1',
    testNumber: 1,
    version: '0.1.0',
    title: 'Tactical Testing Practice Tests Vol. 1',
    sections: ['English', 'Math'],
    importedBy: 'admin_1',
    importedAt: '2025-11-01T10:00:00Z',
  },
];

export const studentProgressData: ScoreProgressData = {
    "studentId": "stu_1029",
    "sectionsProgress": [
        {
            "section": "English",
            "trend": [
                { "attemptId": "ATT_0001", "at": "2025-09-01", "scaled": 28 },
                { "attemptId": "ATT_0002", "at": "2025-09-08", "scaled": 30 },
                { "attemptId": "ATT_0003", "at": "2025-09-15", "scaled": 29 },
                { "attemptId": "ATT_0004", "at": "2025-09-22", "scaled": 32 },
                { "attemptId": "ATT_0005", "at": "2025-10-19", "scaled": 33 },
                { "attemptId": "ATT_0006", "at": "2025-10-20", "scaled": 35 }
            ]
        },
        {
            "section": "Math",
            "trend": [
                { "attemptId": "ATT_M001", "at": "2025-09-02", "scaled": 26 },
                { "attemptId": "ATT_M002", "at": "2025-09-09", "scaled": 27 },
                { "attemptId": "ATT_M003", "at": "2025-09-16", "scaled": 29 },
                { "attemptId": "ATT_M004", "at": "2025-09-23", "scaled": 30 }
            ]
        },
        {
            "section": "Reading",
            "trend": [
                { "attemptId": "ATT_R001", "at": "2025-09-03", "scaled": 30 },
                { "attemptId": "ATT_R002", "at": "2025-09-10", "scaled": 31 },
                { "attemptId": "ATT_R003", "at": "2025-09-17", "scaled": 33 },
                { "attemptId": "ATT_R004", "at": "2025-09-24", "scaled": 32 }
            ]
        },
        {
            "section": "Science",
            "trend": [
                { "attemptId": "ATT_S001", "at": "2025-09-04", "scaled": 25 },
                { "attemptId": "ATT_S002", "at": "2025-09-11", "scaled": 28 },
                { "attemptId": "ATT_S003", "at": "2025-09-18", "scaled": 27 },
                { "attemptId": "ATT_S004", "at": "2025-09-25", "scaled": 30 }
            ]
        }
    ]
};

export const studentAnalyticsData: StudentAnalytics = {
    "studentId": "stu_1029",
    "timePerQuestion": [
        { "section": "English", "attemptId": "ATT_0006", "idealSec": 42.0, "avgSec": 51.0 },
        { "section": "Math", "attemptId": "ATT_M004", "idealSec": 60.0, "avgSec": 58.0 },
        { "section": "Reading", "attemptId": "ATT_R004", "idealSec": 52.5, "avgSec": 55.0 },
        { "section": "Science", "attemptId": "ATT_S004", "idealSec": 52.5, "avgSec": 62.0 }
    ]
};

const MOCK_TEST_SECTIONS: Record<string, TestSection> = {
  English: {
    name: 'English',
    questionCount: 75,
    answerChoices: ['A', 'B', 'C', 'D'],
  },
  Math: {
    name: 'Math',
    questionCount: 60,
    answerChoices: ['A', 'B', 'C', 'D', 'E'],
  },
  Reading: {
    name: 'Reading',
    questionCount: 40,
    answerChoices: ['A', 'B', 'C', 'D'],
  },
  Science: {
    name: 'Science',
    questionCount: 40,
    answerChoices: ['A', 'B', 'C', 'D'],
  },
  Writing: {
    name: 'Writing',
    questionCount: 1, // Essay
    answerChoices: [],
  },
};

export const getMockTestSection = (sectionName: string): TestSection => {
  return MOCK_TEST_SECTIONS[sectionName] || MOCK_TEST_SECTIONS['English'];
};

const generateAnswerKey = (length: number, choices: string[], evenChoices: string[]) => {
  return Array.from({ length }, (_, i) => {
    const questionNumber = i + 1;
    const isEven = questionNumber % 2 === 0;
    const currentChoices = isEven ? evenChoices : choices;
    return currentChoices[i % currentChoices.length];
  });
};


export const mockAnswerKeys: Record<string, string[]> = {
    // Test 1
    'test_1_English': generateAnswerKey(75, ['A', 'B', 'C', 'D'], ['F', 'G', 'H', 'J']),
    'test_1_Math': generateAnswerKey(60, ['A', 'B', 'C', 'D', 'E'], ['F', 'G', 'H', 'J', 'K']),
    'test_1_Reading': generateAnswerKey(40, ['A', 'B', 'C', 'D'], ['F', 'G', 'H', 'J']),
    'test_1_Science': generateAnswerKey(40, ['A', 'B', 'C', 'D'], ['F', 'G', 'H', 'J']),
    // Test 2
    'test_2_English': generateAnswerKey(75, ['B', 'C', 'D', 'A'], ['G', 'H', 'J', 'F']),
    'test_2_Math': generateAnswerKey(60, ['B', 'C', 'D', 'E', 'A'], ['G', 'H', 'J', 'K', 'F']),
    'test_2_Reading': generateAnswerKey(40, ['B', 'C', 'D', 'A'], ['G', 'H', 'J', 'F']),
    'test_2_Science': generateAnswerKey(40, ['B', 'C', 'D', 'A'], ['G', 'H', 'J', 'F']),
    'test_2_Writing': [],
    // Test 3
    'test_3_English': generateAnswerKey(75, ['C', 'D', 'A', 'B'], ['H', 'J', 'F', 'G']),
    'test_3_Math': generateAnswerKey(60, ['C', 'D', 'E', 'A', 'B'], ['H', 'J', 'K', 'F', 'G']),
};
