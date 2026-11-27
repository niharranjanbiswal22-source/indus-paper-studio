import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

const env = import.meta.env as Record<string, string | undefined>;
const firebaseConfig = {
  apiKey: env["VITE_FIREBASE_API_KEY"]?.trim() ?? "",
  authDomain: env["VITE_FIREBASE_AUTH_DOMAIN"]?.trim() ?? "",
  projectId: env["VITE_FIREBASE_PROJECT_ID"]?.trim() ?? "",
  storageBucket: env["VITE_FIREBASE_STORAGE_BUCKET"]?.trim() ?? "",
  messagingSenderId: env["VITE_FIREBASE_MESSAGING_SENDER_ID"]?.trim() ?? "",
  appId: env["VITE_FIREBASE_APP_ID"]?.trim() ?? "",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId,
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined" || !isFirebaseConfigured) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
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
