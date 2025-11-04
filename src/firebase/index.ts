
import { firestore } from './config';

export * from './config';
export * from './AuthListener';
export * from './provider';
export * from './non-blocking-updates';
export * from './use-memo-firebase';

export const useFirestore = () => firestore;
