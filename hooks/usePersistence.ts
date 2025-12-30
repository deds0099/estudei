import { useState, useEffect, useRef } from 'react';
import { auth, db } from '../services/firebase';
import { signInAnonymously, onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { StudyBlock, StudentProfile } from '../types';

interface PersistenceData {
    blocks: StudyBlock[] | null;
    completedBlocks: string[] | null;
    profile: StudentProfile | null;
    rawInput: string | null;
}

export function usePersistence(
    blocks: StudyBlock[],
    completedBlocks: Set<string>,
    profile: StudentProfile,
    rawInput: string,
    setBlocks: (b: StudyBlock[]) => void,
    setCompletedBlocks: (c: Set<string>) => void,
    setProfile: (p: StudentProfile) => void,
    setRawInput: (s: string) => void
) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [synced, setSynced] = useState(false);
    const isFirstLoad = useRef(true);

    // 1. Authenticate
    useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (u) => {
            if (u) {
                setUser(u);
            } else {
                try {
                    await signInAnonymously(auth);
                } catch (error) {
                    console.error("Auth error:", error);
                }
            }
        });
        return () => unsub();
    }, []);

    // 2. Load initial data & Listen for changes (Simplified: Just load once or listen?)
    // For simplicity and to avoid overwriting local changes if offline, we'll just listen.
    useEffect(() => {
        if (!user) return;

        const userDocRef = doc(db, 'users', user.uid);

        const unsubSnapshot = onSnapshot(userDocRef, (docSnap) => {
            if (isFirstLoad.current) {
                if (docSnap.exists()) {
                    const data = docSnap.data() as PersistenceData;
                    if (data.blocks) setBlocks(data.blocks);
                    if (data.completedBlocks) setCompletedBlocks(new Set(data.completedBlocks));
                    if (data.profile) setProfile(data.profile);
                    if (data.rawInput) setRawInput(data.rawInput);
                }
                setLoading(false);
                isFirstLoad.current = false;
                // Allow saving after initial load
                setTimeout(() => setSynced(true), 1000);
            }
        }, (error) => {
            console.error("Firestore error:", error);
            setLoading(false);
        });

        return () => unsubSnapshot();
    }, [user]);

    // 3. Save changes
    useEffect(() => {
        if (!user || !synced || loading) return;

        const saveData = async () => {
            const userDocRef = doc(db, 'users', user.uid);
            try {
                await setDoc(userDocRef, {
                    blocks,
                    completedBlocks: Array.from(completedBlocks),
                    profile,
                    rawInput,
                    lastUpdated: new Date()
                }, { merge: true });
            } catch (e) {
                console.error("Error saving:", e);
            }
        };

        const timer = setTimeout(saveData, 2000); // Debounce
        return () => clearTimeout(timer);
    }, [blocks, completedBlocks, profile, rawInput, user, synced, loading]);

    return { loadingAuth: loading };
}
