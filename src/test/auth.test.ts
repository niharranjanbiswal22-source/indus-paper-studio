import { describe, it, expect } from "vitest";
import {
  friendlyAuthError,
  getMissingFirebaseKeys,
  isFirebaseConfigured,
  isNativeCapacitor,
} from "@/lib/firebase";

describe("Firebase Auth helpers", () => {
  it("maps Firebase auth error codes to clear messages", () => {
    expect(friendlyAuthError({ code: "auth/wrong-password" })).toMatch(/incorrect password/i);
    expect(friendlyAuthError({ code: "auth/email-already-in-use" })).toMatch(/already exists/i);
    expect(friendlyAuthError({ code: "auth/unauthorized-domain" })).toMatch(/authorized/i);
    expect(friendlyAuthError(new Error("Custom failure"))).toBe("Custom failure");
  });

  it("reports configuration state and runtime environment cleanly without throwing", () => {
    expect(typeof isFirebaseConfigured).toBe("boolean");
    expect(Array.isArray(getMissingFirebaseKeys())).toBe(true);
    expect(isNativeCapacitor()).toBe(false);
  });
});
