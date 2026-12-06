import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on nonexistent test doc confirms live connectivity to Firestore
    return true;
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  await ensureUserProfileDocument(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function ensureUserProfileDocument(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Workspace Owner').slice(0, 120),
        email: (user.email || 'user@example.com').slice(0, 180),
        preferredLanguage: 'en',
        theme: 'light',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export interface PersistedWorkspacePatch {
  id: string;
  businessName: string;
  storeDomain: string;
  aiProvider: 'auto' | 'gemini' | 'openai' | 'anthropic';
  aiMode: 'manual' | 'hybrid' | 'automatic';
  shippingPolicy?: string;
  returnPolicy?: string;
  brandVoice?: string;
}

export async function loadWorkspaceSnapshot(
  workspaceId: string
): Promise<PersistedWorkspacePatch | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const wsPath = `workspaces/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: String(d.id || workspaceId),
      businessName: typeof d.businessName === 'string' ? d.businessName : 'Yahivo',
      storeDomain: typeof d.storeDomain === 'string' ? d.storeDomain : 'www.yahivo.com',
      aiProvider: ['auto', 'gemini', 'openai', 'anthropic'].includes(d.aiProvider)
        ? d.aiProvider
        : 'auto',
      aiMode: ['manual', 'hybrid', 'automatic'].includes(d.aiMode) ? d.aiMode : 'hybrid',
      shippingPolicy: typeof d.shippingPolicy === 'string' ? d.shippingPolicy : undefined,
      returnPolicy: typeof d.returnPolicy === 'string' ? d.returnPolicy : undefined,
      brandVoice: typeof d.brandVoice === 'string' ? d.brandVoice : undefined,
    };
  } catch (error) {
    // Non-fatal if tenant doc does not exist yet or user hasn't created one
    console.warn('Workspace load skipped:', wsPath, error);
    return null;
  }
}

export async function persistWorkspaceSnapshot(params: {
  workspaceId: string;
  businessName: string;
  storeDomain: string;
  aiProvider: 'auto' | 'gemini' | 'openai' | 'anthropic';
  aiMode: 'manual' | 'hybrid' | 'automatic';
  shippingPolicy: string;
  returnPolicy: string;
  brandVoice: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const wsPath = `workspaces/${params.workspaceId}`;
  try {
    const ref = doc(db, 'workspaces', params.workspaceId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: params.workspaceId,
        ownerId: user.uid,
        businessName: params.businessName.slice(0, 140),
        storeDomain: params.storeDomain.slice(0, 180),
        planTier: 'professional',
        subscriptionStatus: 'trialing',
        aiProvider: params.aiProvider,
        aiMode: params.aiMode,
        aiMonthlyLimit: 5000,
        aiMonthlyUsed: 0,
        shippingPolicy: params.shippingPolicy.slice(0, 2000),
        returnPolicy: params.returnPolicy.slice(0, 2000),
        brandVoice: params.brandVoice.slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          businessName: params.businessName.slice(0, 140),
          storeDomain: params.storeDomain.slice(0, 180),
          aiProvider: params.aiProvider,
          aiMode: params.aiMode,
          shippingPolicy: params.shippingPolicy.slice(0, 2000),
          returnPolicy: params.returnPolicy.slice(0, 2000),
          brandVoice: params.brandVoice.slice(0, 1000),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}

export async function appendWorkspaceAuditLog(params: {
  workspaceId: string;
  action: string;
  target: string;
  details: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `workspaces/${params.workspaceId}/auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'workspaces', params.workspaceId, 'auditLogs', logId), {
      id: logId,
      workspaceId: params.workspaceId,
      actorUid: user.uid,
      action: params.action.slice(0, 120),
      target: params.target.slice(0, 180),
      details: params.details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-fatal if workspace doc wasn't yet seeded on Firestore for demo mode
    console.warn('Audit log sync skipped for local demo workspace:', path, error);
  }
}

export async function persistCareerProfileToFirestore(params: {
  fullName: string;
  email: string;
  currentTitle: string;
  yearsExperience: number;
  expectedSalaryMinUsd: number;
  expectedSalaryMaxUsd: number;
  preferredAiProvider: 'auto' | 'gemini' | 'openai' | 'anthropic';
  subscriptionPlanId: 'career_starter' | 'career_pro' | 'career_executive';
  subscriptionStatus: 'trialing' | 'active' | 'canceled';
  encryptedCvSummary?: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const profilePath = `careerProfiles/${user.uid}`;
  try {
    const ref = doc(db, 'careerProfiles', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        fullName: (params.fullName || 'Career User').slice(0, 120),
        email: (params.email || user.email || 'user@example.com').slice(0, 180),
        currentTitle: (params.currentTitle || 'Engineer').slice(0, 140),
        yearsExperience: Math.max(0, Math.min(60, Math.round(params.yearsExperience || 0))),
        expectedSalaryMinUsd: Math.max(0, Math.min(500000, Math.round(params.expectedSalaryMinUsd || 0))),
        expectedSalaryMaxUsd: Math.max(0, Math.min(1000000, Math.round(params.expectedSalaryMaxUsd || 0))),
        preferredAiProvider: params.preferredAiProvider,
        subscriptionPlanId: params.subscriptionPlanId,
        subscriptionStatus: 'trialing',
        encryptedCvSummary: (params.encryptedCvSummary || '').slice(0, 12000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          fullName: (params.fullName || 'Career User').slice(0, 120),
          currentTitle: (params.currentTitle || 'Engineer').slice(0, 140),
          yearsExperience: Math.max(0, Math.min(60, Math.round(params.yearsExperience || 0))),
          expectedSalaryMinUsd: Math.max(0, Math.min(500000, Math.round(params.expectedSalaryMinUsd || 0))),
          expectedSalaryMaxUsd: Math.max(0, Math.min(1000000, Math.round(params.expectedSalaryMaxUsd || 0))),
          preferredAiProvider: params.preferredAiProvider,
          subscriptionPlanId: params.subscriptionPlanId,
          subscriptionStatus: params.subscriptionStatus,
          encryptedCvSummary: (params.encryptedCvSummary || '').slice(0, 12000),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function persistCareerApplicationToFirestore(params: {
  id: string;
  jobId: string;
  dedupeKey: string;
  jobTitle: string;
  company: string;
  location: string;
  platform: 'linkedin' | 'indeed' | 'bayt' | 'gulftalent' | 'company_career_site';
  officialApplyUrl: string;
  compatibilityScore: number;
  status: 'discovered' | 'shortlisted' | 'pending_approval' | 'ready_for_official_portal' | 'submitted' | 'interview' | 'rejected' | 'offer';
  userApproved: boolean;
  submissionMethod: 'official_api' | 'prepared_portal_redirect' | 'pending';
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (!params.officialApplyUrl.startsWith('https://')) return false;
  const appId = params.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const appPath = `careerProfiles/${user.uid}/applications/${appId}`;
  try {
    const ref = doc(db, 'careerProfiles', user.uid, 'applications', appId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: appId,
        ownerId: user.uid,
        jobId: params.jobId.slice(0, 128),
        dedupeKey: params.dedupeKey.slice(0, 240),
        jobTitle: params.jobTitle.slice(0, 160),
        company: params.company.slice(0, 120),
        location: params.location.slice(0, 120),
        platform: params.platform,
        officialApplyUrl: params.officialApplyUrl.slice(0, 500),
        compatibilityScore: Math.max(0, Math.min(100, Math.round(params.compatibilityScore))),
        status: 'pending_approval',
        userApproved: false,
        submissionMethod: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          userApproved: params.userApproved,
          status: params.status,
          submissionMethod: params.submissionMethod,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return true;
  } catch (error) {
    console.warn('Career application Firestore sync skipped:', appPath, error);
    return false;
  }
}

