import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? "",
};

export function getMissingFirebaseKeys(): string[] {
  const missing: string[] = [];
  if (!firebaseConfig.apiKey) missing.push("VITE_FIREBASE_API_KEY");
  if (!firebaseConfig.authDomain) missing.push("VITE_FIREBASE_AUTH_DOMAIN");
  if (!firebaseConfig.projectId) missing.push("VITE_FIREBASE_PROJECT_ID");
  if (!firebaseConfig.appId) missing.push("VITE_FIREBASE_APP_ID");
  return missing;
}

export const isFirebaseConfigured = getMissingFirebaseKeys().length === 0;

/**
 * Returns true when running inside Capacitor's native Android/iOS shell rather
 * than a regular web browser.
 */
export function isNativeCapacitor(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined" || !isFirebaseConfigured) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    if (isNativeCapacitor()) {
      try {
        cachedAuth = initializeAuth(cachedApp, {
          persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        });
      } catch {
        cachedAuth = getAuth(cachedApp);
      }
    } else {
      cachedAuth = getAuth(cachedApp);
    }
  }
  return cachedAuth;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-disabled": "This account has been disabled. Contact support.",
  "auth/user-not-found": "No account found with this email address.",
  "auth/wrong-password": "Incorrect password. Try again or reset your password.",
  "auth/invalid-credential": "Invalid email or password. Please check and try again.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/weak-password": "Password is too weak. Use at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  "auth/popup-closed-by-user": "Google sign-in popup was closed before completing.",
  "auth/popup-blocked": "Sign-in popup was blocked by your browser. Allow popups and retry.",
  "auth/cancelled-popup-request": "Sign-in request was cancelled.",
  "auth/unauthorized-domain":
    "This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).",
  "auth/operation-not-allowed":
    "This sign-in method is not enabled in Firebase Authentication Console yet.",
  "auth/network-request-failed": "Network error. Check your internet connection and retry.",
  "auth/requires-recent-login":
    "For your security, please re-confirm your password or Google sign-in before deleting your account.",
};

export function friendlyAuthError(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = String((err as { code: unknown }).code);
    if (AUTH_ERROR_MESSAGES[code]) return AUTH_ERROR_MESSAGES[code];
  }
  if (err instanceof Error && err.message) return err.message;
  return "Authentication failed. Please try again.";
}
