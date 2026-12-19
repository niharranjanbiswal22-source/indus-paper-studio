import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  friendlyAuthError,
  getFirebaseAuth,
  isFirebaseConfigured,
  isNativeCapacitor,
} from "@/lib/firebase";
import { clearAllFiles } from "@/lib/file-store";
import { loadSettings, saveSettings } from "@/lib/settings-store";

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerIds: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resendVerification: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  deleteAccount: (opts?: {
    currentPassword?: string;
    clearLocalLibrary?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(u: User): AuthUser {
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    photoURL: u.photoURL,
    emailVerified: u.emailVerified,
    providerIds: u.providerData.map((p) => p.providerId),
  };
}

function requireAuth() {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      "Firebase Authentication is not configured yet. Add your VITE_FIREBASE_* keys to .env.local or run Firebase setup.",
    );
  }
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }
    if (!isNativeCapacitor()) {
      getRedirectResult(auth).catch(() => {});
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const mapped = toAuthUser(fbUser);
        setUser(mapped);
        if (mapped.displayName) {
          const cur = loadSettings();
          if (cur.userName === "Nihar Ranjan Biswal" || !cur.userName.trim()) {
            saveSettings({ ...cur, userName: mapped.displayName });
          }
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    const auth = requireAuth();
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setUser(toAuthUser(cred.user));
    } catch (e) {
      throw new Error(friendlyAuthError(e));
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const auth = requireAuth();
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = name.trim();
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        const cur = loadSettings();
        saveSettings({ ...cur, userName: cleanName });
      }
      void sendEmailVerification(cred.user).catch(() => {});
      setUser({
        ...toAuthUser(cred.user),
        displayName: cleanName || cred.user.displayName,
      });
    } catch (e) {
      throw new Error(friendlyAuthError(e));
    }
  };

  const resetPassword = async (email: string) => {
    const auth = requireAuth();
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (e) {
      throw new Error(friendlyAuthError(e));
    }
  };

  const signInWithGoogle = async () => {
    const auth = requireAuth();
    if (isNativeCapacitor()) {
      throw new Error(
        "Google Sign-In inside the Android APK requires native Android Google Sign-In setup (google-services.json + SHA-1). Please sign in or register using Email & Password above.",
      );
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      const code =
        typeof e === "object" && e !== null && "code" in e
          ? String((e as { code: unknown }).code)
          : "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw new Error(friendlyAuthError(e));
    }
  };

  const resendVerification = async () => {
    const auth = requireAuth();
    if (!auth.currentUser) throw new Error("No signed-in user");
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (e) {
      throw new Error(friendlyAuthError(e));
    }
  };

  const updateDisplayName = async (name: string) => {
    const auth = requireAuth();
    if (!auth.currentUser) return;
    try {
      await updateProfile(auth.currentUser, { displayName: name.trim() });
      setUser(toAuthUser(auth.currentUser));
    } catch (e) {
      throw new Error(friendlyAuthError(e));
    }
  };

  const signOutUser = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  };

  const deleteAccount = async (opts?: {
    currentPassword?: string;
    clearLocalLibrary?: boolean;
  }) => {
    const auth = requireAuth();
    const current = auth.currentUser;
    if (!current) throw new Error("No signed-in user to delete.");
    try {
      await deleteUser(current);
    } catch (e) {
      const code =
        typeof e === "object" && e !== null && "code" in e
          ? String((e as { code: unknown }).code)
          : "";
      if (code === "auth/requires-recent-login") {
        const usesGoogle = current.providerData.some((p) => p.providerId === "google.com");
        if (usesGoogle) {
          if (isNativeCapacitor()) {
            throw new Error(
              "Re-authenticating with Google inside the standalone Android APK requires native Google Sign-In setup. Please delete this Google-linked account from the INDUS PDF web app.",
            );
          }
          await reauthenticateWithPopup(current, new GoogleAuthProvider());
          await deleteUser(current);
        } else if (opts?.currentPassword && current.email) {
          const cred = EmailAuthProvider.credential(current.email, opts.currentPassword);
          await reauthenticateWithCredential(current, cred);
          await deleteUser(current);
        } else {
          throw new Error(friendlyAuthError(e));
        }
      } else {
        throw new Error(friendlyAuthError(e));
      }
    }

    if (opts?.clearLocalLibrary) {
      await clearAllFiles().catch(() => {});
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("indus-pdf-saved-sigs-v1");
      }
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configured: isFirebaseConfigured,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        signInWithGoogle,
        resendVerification,
        updateDisplayName,
        signOutUser,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (ctx) return ctx;
  return {
    user: null,
    loading: false,
    configured: isFirebaseConfigured,
    signInWithEmail: async () => {
      throw new Error("AuthProvider missing");
    },
    registerWithEmail: async () => {
      throw new Error("AuthProvider missing");
    },
    resetPassword: async () => {
      throw new Error("AuthProvider missing");
    },
    signInWithGoogle: async () => {
      throw new Error("AuthProvider missing");
    },
    resendVerification: async () => {
      throw new Error("AuthProvider missing");
    },
    updateDisplayName: async () => {},
    signOutUser: async () => {},
    deleteAccount: async () => {
      throw new Error("AuthProvider missing");
    },
  };
}
