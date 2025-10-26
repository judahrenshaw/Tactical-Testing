
'use client';
import {
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import type { TestSummaryData, TimePerQuestionData } from '@/app/lib/types';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { addDoc, collection, doc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import type { CompositeScoreData } from '@/components/charts/composite-score-chart';
import type { SectionScoresData } from '@/components/charts/score-progress-chart';

const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};


// Custom hook for components to get attempt data for a specific student (or the logged-in user)
export const useTestAttempts = (studentId?: string, enabled = true) => {
    const { user: authUser, isUserLoading } = useUser();
    const firestore = useFirestore();
    const targetUserId = studentId || authUser?.uid;

    const attemptsCollection = useMemoFirebase(() => {
      if (!firestore || !targetUserId || !enabled) return null;
      return collection(firestore, 'users', targetUserId, 'attempts');
    }, [firestore, targetUserId, enabled]);
  
    const { data: firestoreAttempts, isLoading: isFirestoreLoading, error } = useCollection<TestSummaryData>(attemptsCollection);

    useEffect(() => {
      if (error) {
        console.error("Error fetching test attempts:", error);
      }
    }, [error]);

    const attempts = useMemo(() => firestoreAttempts || [], [firestoreAttempts]);

    const { practiceAttempts, mockExamAttempts, compositeScores, sectionScores, timePerQuestion } = useMemo(() => {
        const practice: TestSummaryData[] = [];
        const mock: TestSummaryData[] = [];
        const sectionScoresData: SectionScoresData[] = [];
        const compositeScoresData: CompositeScoreData[] = [];

        attempts.forEach(attempt => {
            if (attempt.isMockExam) {
                mock.push(attempt);
            } else {
                practice.push(attempt);
            }
        });
        
        practice.sort((a,b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
        mock.sort((a,b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

        // Group mock exams for chart calculations
        const examSessions: Record<string, TestSummaryData[]> = {};
        mock.forEach(attempt => {
            const key = attempt.sessionId || `session_${new Date(attempt.completedAt).toISOString().split('T')[0]}_${attempt.test.id}`;
            if (!examSessions[key]) {
                examSessions[key] = [];
            }
            examSessions[key].push(attempt);
        });

        const sortedSessions = Object.values(examSessions).sort((a,b) => new Date(a[0].completedAt).getTime() - new Date(b[0].completedAt).getTime());

        sortedSessions.forEach((session, index) => {
            const attemptName = `Attempt ${index + 1}`;
            const sessionData: Partial<SectionScoresData> & { name: string } = { name: attemptName };
            const compositeEligibleScores: number[] = [];

            session.forEach(attempt => {
                if (['English', 'Math', 'Reading', 'Science', 'Writing'].includes(attempt.sectionName)) {
                    (sessionData as any)[attempt.sectionName] = attempt.scaledScore || 0;
                }
                if (['English', 'Math', 'Reading'].includes(attempt.sectionName)) {
                    compositeEligibleScores.push(attempt.scaledScore || 0);
                }
            });
            sectionScoresData.push(sessionData as SectionScoresData);

            if (compositeEligibleScores.length >= 3) {
                const avg = compositeEligibleScores.reduce((sum, score) => sum + score, 0) / compositeEligibleScores.length;
                compositeScoresData.push({
                    name: attemptName,
                    composite: Math.round(avg),
                });
            }
        });
        
        // Calculate Time Per Question
        const timeData: TimePerQuestionData[] = [];
        attempts.forEach(attempt => {
            const totalQuestionsAnswered = attempt.answers.filter(a => a.selectedAnswer).length;
            if(totalQuestionsAnswered > 0 && MOCK_IDEAL_TIMES[attempt.sectionName]) {
                 const avgTime = attempt.answers.reduce((sum, a) => sum + a.timeSpent, 0) / totalQuestionsAnswered;
                timeData.push({
                    section: attempt.sectionName,
                    attemptId: attempt.id,
                    idealSec: MOCK_IDEAL_TIMES[attempt.sectionName],
                    avgSec: parseFloat(avgTime.toFixed(1)),
                });
            }
        });
    
        const latestTimePerQuestion = Object.values(timeData.reduce((acc, cur) => {
            acc[cur.section] = cur;
            return acc;
        }, {} as Record<string, TimePerQuestionData>));

        return { 
            practiceAttempts: practice, 
            mockExamAttempts: mock,
            compositeScores: compositeScoresData,
            sectionScores: sectionScoresData,
            timePerQuestion: latestTimePerQuestion,
        };

    }, [attempts]);

    return {
        attempts,
        practiceAttempts,
        mockExamAttempts,
        compositeScores,
        sectionScores,
        timePerQuestion,
        isLoading: (isUserLoading || isFirestoreLoading) && enabled
    }
};

export const useAddMultipleAttempts = () => {
    const { user: authUser } = useUser();
    const firestore = useFirestore();

    return useCallback((newAttemptsData: (Omit<TestSummaryData, 'id' | 'completedAt' | 'studentId'> & { sessionId?: string })[]) => {
        if (!authUser || !firestore) return;
  
        const batch = writeBatch(firestore);
        const attemptsCollection = collection(firestore, 'users', authUser.uid, 'attempts');

        newAttemptsData.forEach((data, i) => {
            const docRef = doc(attemptsCollection);
            const attemptWithMetadata = {
                ...data,
                id: docRef.id,
                completedAt: new Date().toISOString(),
                studentId: authUser.uid,
            };
            batch.set(docRef, attemptWithMetadata);
        });

        batch.commit().catch(serverError => {
            const permissionError = new FirestorePermissionError({
              path: attemptsCollection.path,
              operation: 'create',
              requestResourceData: newAttemptsData,
            });
            errorEmitter.emit('permission-error', permissionError);
        });
      }, [firestore, authUser]);
};

export const useDeleteAttempt = () => {
    const firestore = useFirestore();

    return useCallback((studentId: string, attemptId: string) => {
        if (!studentId || !firestore) return;
        const attemptRef = doc(firestore, 'users', studentId, 'attempts', attemptId);
        
        deleteDoc(attemptRef).catch(serverError => {
            const permissionError = new FirestorePermissionError({
                path: attemptRef.path,
                operation: 'delete',
            });
            errorEmitter.emit('permission-error', permissionError);
        });
    
      }, [firestore]);
};

// Convenience hook for adding a single attempt
export const useAddAttempt = () => {
    const addMultipleAttempts = useAddMultipleAttempts();
    return useCallback((newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt' | 'studentId'>) => {
        addMultipleAttempts([newAttemptData]);
    }, [addMultipleAttempts]);
};


    