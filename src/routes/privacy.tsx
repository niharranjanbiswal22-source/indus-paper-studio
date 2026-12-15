import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Camera, HardDrive, UserCheck, Trash2 } from "lucide-react";
import { ToolShell } from "@/components/tool-shell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — INDUS PDF" },
      {
        name: "description",
        content:
          "How INDUS PDF protects your documents, camera access, local storage, and optional account data.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <ToolShell
      title="Privacy Policy"
      subtitle="Effective Date: November 28, 2026 · INDUS PDF (com.niharinduspdf.app)"
    >
      <div className="space-y-5 rounded-3xl border bg-card p-6 text-sm leading-relaxed shadow-soft">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> 1. On-Device Document Processing
          </h2>
          <p className="text-muted-foreground">
            INDUS PDF processes all PDFs, images, scans, OCR text recognition, signatures,
            watermarks, redactions, and AES-256 encryption{" "}
            <strong>100% locally on your device</strong> in browser/app memory. Your documents are
            never uploaded to our servers.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <HardDrive className="h-4 w-4 text-primary" /> 2. Local Storage (On-Device Library)
          </h2>
          <p className="text-muted-foreground">
            Files you create, scan, or import are stored locally in your browser&apos;s IndexedDB
            storage, and preferences (such as Light/Dark theme, saved signatures, and default PDF
            page size) are stored in LocalStorage. You can clear all local documents anytime from{" "}
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Settings
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Camera className="h-4 w-4 text-primary" /> 3. Camera &amp; File Permissions
          </h2>
          <p className="text-muted-foreground">
            Camera access is requested only when you tap <strong>Start Camera</strong> inside the{" "}
            <Link to="/scanner" className="font-semibold text-primary hover:underline">
              Document Scanner
            </Link>
            . Captured frames are processed directly on-device and never transmitted remotely. File
            access is granted strictly for files you explicitly select or drop.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <UserCheck className="h-4 w-4 text-primary" /> 4. Optional Account &amp; Authentication
          </h2>
          <p className="text-muted-foreground">
            You can use all PDF tools offline without creating an account. If you choose to sign in
            via Email/Password or Google Sign-In (powered by Google Firebase Authentication), we
            receive only your authentication identifier (<code>uid</code>), email address, display
            name, and optional profile avatar URL solely to manage your sign-in session.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Trash2 className="h-4 w-4 text-destructive" /> 5. Account &amp; Data Deletion
          </h2>
          <p className="text-muted-foreground">
            You can permanently delete your account and optionally wipe all locally stored files and
            signatures directly inside the app via{" "}
            <Link
              to="/auth"
              search={{ mode: "login" }}
              className="font-semibold text-primary hover:underline"
            >
              Account
            </Link>{" "}
            or{" "}
            <Link to="/settings" className="font-semibold text-primary hover:underline">
              Settings → Delete Account
            </Link>
            . Deletion immediately removes your Firebase Auth record.
          </p>
        </section>

        <section className="space-y-1 border-t pt-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Developer &amp; Grievance Officer Contact</p>
          <p>Application: INDUS PDF (com.niharinduspdf.app)</p>
          <p>Developer: Nihar Ranjan Biswal</p>
          <p>Developer Support Email: niharbiswal955@gmail.com</p>
          <p>Grievance Officer: Nihar Ranjan Biswal</p>
          <p>Grievance Officer Email: niharbiswal955@gmail.com</p>
          <p>Support Contact Number: +91-9556637112</p>
        </section>
      </div>
    </ToolShell>
  );
}
