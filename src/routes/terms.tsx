import { createFileRoute, Link } from "@tanstack/react-router";
import { ToolShell } from "@/components/tool-shell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — INDUS PDF" },
      {
        name: "description",
        content: "Terms of use for INDUS PDF document tools and offline PDF processing.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <ToolShell title="Terms & Conditions" subtitle="Effective Date: November 28, 2026 · INDUS PDF">
      <div className="space-y-5 rounded-3xl border bg-card p-6 text-sm leading-relaxed shadow-soft">
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-foreground">
            1. Acceptance of Terms
          </h2>
          <p className="text-muted-foreground">
            By using INDUS PDF, you agree to these terms and our{" "}
            <Link to="/privacy" className="font-semibold text-primary hover:underline">
              Privacy Policy
            </Link>
            . INDUS PDF is provided as a local-first productivity utility for creating, organizing,
            scanning, signing, compressing, and protecting PDF documents.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="font-display text-base font-bold text-foreground">
            2. User Content &amp; Backups
          </h2>
          <p className="text-muted-foreground">
            You retain 100% ownership and responsibility for all documents you process. Because
            INDUS PDF stores your library locally on your device without uploading files to a cloud
            server, clearing browser data or deleting files removes your local copies
            permanently—please keep external backups of critical documents.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="font-display text-base font-bold text-foreground">
            3. Signatures &amp; Security Features
          </h2>
          <p className="text-muted-foreground">
            The Sign PDF tool embeds visual electronic signatures onto PDF pages and does not issue
            third-party government/PKI digital certificates. Remember passwords used in Protect PDF
            (AES-256), as lost passwords cannot be recovered by INDUS PDF.
          </p>
        </section>

        <section className="space-y-2 border-t pt-4">
          <h2 className="font-display text-base font-bold text-foreground">4. Acceptable Use</h2>
          <p className="text-muted-foreground">
            You agree not to use INDUS PDF for unlawful document forgery, unauthorized decryption of
            protected files you do not own or have permission to access, or abusive automated
            requests against authentication services.
          </p>
        </section>

        <section className="space-y-1 border-t pt-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Developer Info</p>
          <p>INDUS PDF · Developed by Nihar Ranjan Biswal (com.niharinduspdf.app)</p>
        </section>
      </div>
    </ToolShell>
  );
}
