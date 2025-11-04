
'use client';
import {
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import type { TestSummaryData, TimePerQuestionData } from '@/app/lib/types';
import { useFirestore } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { useAuth } from '@/contexts/auth-context';
import { addDoc, collection, doc, deleteDoc, writeBatch } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import type { CompositeScoreData } from '@/components/charts/composite-score-chart';
import type { SectionScoresData } from '@/components/charts/score-progress-chart';
import { useMemoFirebase } from '@/firebase/use-memo-firebase';

const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};


// Custom hook for components to get attempt data for a specific student (or the logged-in user)
export const useTestAttempts = (studentId?: string, enabled = true) => {
    const { user: authUser, isAuthLoading: isUserLoading } = useAuth();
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

    const processedData = useMemo(() => {
        const practiceAttempts: TestSummaryData[] = [];
        const mockExamAttempts: TestSummaryData[] = [];
        
        attempts.forEach(attempt => {
            if (attempt.isMockExam) {
                mockExamAttempts.push(attempt);
            } else {
                practiceAttempts.push(attempt);
            }
        });
        
        practiceAttempts.sort((a,b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
        mockExamAttempts.sort((a,b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

        // --- MOCK EXAM CALCULATIONS ---
        const examSessions: Record<string, TestSummaryData[]> = {};
        mockExamAttempts.forEach(attempt => {
            const key = attempt.sessionId || `session_${new Date(attempt.completedAt).toISOString().split('T')[0]}_${attempt.test.id}`;
            if (!examSessions[key]) {
                examSessions[key] = [];
            }
            examSessions[key].push(attempt);
        });

        const sortedSessions = Object.values(examSessions).sort((a,b) => new Date(a[0].completedAt).getTime() - new Date(b[0].completedAt).getTime());
        
        const mockExamSectionScores: SectionScoresData[] = [];
        const compositeScores: CompositeScoreData[] = [];
        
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
            mockExamSectionScores.push(sessionData as SectionScoresData);

            if (compositeEligibleScores.length >= 3) {
                const avg = compositeEligibleScores.reduce((sum, score) => sum + score, 0) / compositeEligibleScores.length;
                compositeScores.push({
                    name: attemptName,
                    composite: Math.round(avg),
                });
            }
        });

        const latestMockTimePerQuestion = Object.values(
            mockExamAttempts
                .map(attempt => {
                    const totalQuestionsAnswered = attempt.answers.filter(a => a.selectedAnswer).length;
                    if(totalQuestionsAnswered > 0 && MOCK_IDEAL_TIMES[attempt.sectionName]) {
                        const avgTime = attempt.answers.reduce((sum, a) => sum + a.timeSpent, 0) / totalQuestionsAnswered;
                        return {
                            section: attempt.sectionName,
                            attemptId: attempt.id,
                            idealSec: MOCK_IDEAL_TIMES[attempt.sectionName],
                            avgSec: parseFloat(avgTime.toFixed(1)),
                        };
                    }
                    return null;
                })
                .filter((item): item is TimePerQuestionData => !!item)
                .reduce((acc, cur) => {
                    acc[cur.section] = cur; // Keep only the latest one per section
                    return acc;
                }, {} as Record<string, TimePerQuestionData>)
        );


        // --- PRACTICE SECTION CALCULATIONS ---
        const practiceSectionScores: SectionScoresData[] = [];
        // Group by section, then create a series for each
        const practiceBySection: Record<string, TestSummaryData[]> = {};
        practiceAttempts.forEach(attempt => {
            if (!practiceBySection[attempt.sectionName]) {
                practiceBySection[attempt.sectionName] = [];
            }
            practiceBySection[attempt.sectionName].push(attempt);
        });

        const maxAttempts = Object.values(practiceBySection).reduce((max, arr) => Math.max(max, arr.length), 0);
        
        for (let i = 0; i < maxAttempts; i++) {
            const attemptName = `Attempt ${i + 1}`;
            const attemptData: Partial<SectionScoresData> & { name: string } = { name: attemptName };
            Object.keys(practiceBySection).forEach(sectionName => {
                const sectionAttempts = practiceBySection[sectionName];
                if (sectionAttempts && sectionAttempts[i]) {
                    (attemptData as any)[sectionName] = sectionAttempts[i].scaledScore;
                }
            });
            practiceSectionScores.push(attemptData as SectionScoresData);
        }
        
        const latestPracticeTimePerQuestion = Object.values(
            practiceAttempts
                .map(attempt => {
                    const totalQuestionsAnswered = attempt.answers.filter(a => a.selectedAnswer).length;
                    if(totalQuestionsAnswered > 0 && MOCK_IDEAL_TIMES[attempt.sectionName]) {
                        const avgTime = attempt.answers.reduce((sum, a) => sum + a.timeSpent, 0) / totalQuestionsAnswered;
                        return {
                            section: attempt.sectionName,
                            attemptId: attempt.id,
                            idealSec: MOCK_IDEAL_TIMES[attempt.sectionName],
                            avgSec: parseFloat(avgTime.toFixed(1)),
                        };
                    }
                    return null;
                })
                .filter((item): item is TimePerQuestionData => !!item)
                .reduce((acc, cur) => {
                    acc[cur.section] = cur; // Keep only the latest one per section
                    return acc;
                }, {} as Record<string, TimePerQuestionData>)
        );

        return { 
            practiceAttempts, 
            mockExamAttempts,
            mockExamData: {
                compositeScores,
                sectionScores: mockExamSectionScores,
                timePerQuestion: latestMockTimePerQuestion,
            },
            practiceData: {
                sectionScores: practiceSectionScores,
                timePerQuestion: latestPracticeTimePerQuestion,
            }
        };

    }, [attempts]);

    return {
        attempts,
        ...processedData,
        isLoading: (isUserLoading || isFirestoreLoading) && enabled
    }
};

export const useAddMultipleAttempts = () => {
    const { user: authUser } = useAuth();
    const firestore = useFirestore();

    return useCallback((newAttemptsData: (Omit<TestSummaryData, 'id' | 'completedAt'> & { sessionId?: string })[]) => {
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
    return useCallback((newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
        addMultipleAttempts([newAttemptData]);
    }, [addMultipleAttempts]);
};
