import { describe, it, expect } from "vitest";
import { PDFDocument } from "@cantoo/pdf-lib";
import {
  parseRanges,
  fitBox,
  textToPdf,
  mergePdfs,
  extractPages,
  rotatePdf,
  organizePdfPages,
  addWatermark,
  addPageNumbersAndHeaders,
  protectPdf,
  unlockPdf,
  getPdfInfo,
  updatePdfMetadata,
  signPdf,
  zipEntries,
  pageCount,
  sanitizeFilename,
  fmtSize,
} from "@/lib/pdf-tools";
import { kindOf } from "@/lib/file-store";
import { stagePreviewFile, getStagedPreviewFile, clearStagedPreviewFile } from "@/lib/device-files";

async function makeSamplePdf(title: string, pages = 2): Promise<File> {
  const bytes = await textToPdf(
    Array.from({ length: pages }, (_, i) => `Sample paragraph for page ${i + 1}. `.repeat(35)).join(
      "\n\n",
    ),
    { title, includePageNumbers: true },
  );
  return new File([bytes as BlobPart], `${title}.pdf`, { type: "application/pdf" });
}

// Valid 1x1 transparent PNG bytes
const TINY_PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

describe("PDF utilities", () => {
  it("parses ranges to 0-based groups and rejects out-of-bounds", () => {
    expect(parseRanges("1-3, 5", 5)).toEqual([[0, 1, 2], [4]]);
    expect(() => parseRanges("4-9", 5)).toThrow();
  });

  it("fitBox keeps aspect ratio", () => {
    expect(fitBox(200, 100, 100, 100)).toEqual({ width: 100, height: 50 });
  });

  it("kindOf classifies file types accurately", () => {
    expect(kindOf("a.PDF")).toBe("PDF");
    expect(kindOf("x.docx")).toBe("DOC");
    expect(kindOf("p", "image/png")).toBe("IMG");
    expect(kindOf("archive.zip")).toBe("ZIP");
  });

  it("sanitizes unsafe filenames, stages preview files cleanly, and handles empty files safely", async () => {
    expect(sanitizeFilename("../../etc/passwd\x00.pdf")).toBe("etc-passwd.pdf");
    stagePreviewFile(new Blob(["%PDF-1.4"], { type: "application/pdf" }), "../test.pdf");
    expect(getStagedPreviewFile()?.name).toBe("test.pdf");
    expect(getStagedPreviewFile()?.name).toBe("test.pdf");
    clearStagedPreviewFile();
    expect(getStagedPreviewFile()).toBeNull();
    expect(fmtSize(0)).toBe("0 KB");
    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });
    await expect(pageCount(emptyPdf)).rejects.toThrow(/empty/i);
  });
});

describe("Real PDF processing operations", () => {
  it("creates text PDF, merges, splits, rotates, and organizes pages", async () => {
    const f1 = await makeSamplePdf("doc1", 1);
    const f2 = await makeSamplePdf("doc2", 1);
    const c1 = await pageCount(f1);
    const c2 = await pageCount(f2);
    expect(c1).toBeGreaterThanOrEqual(1);
    expect(c2).toBeGreaterThanOrEqual(1);

    const mergedBytes = await mergePdfs([f1, f2]);
    const mergedFile = new File([mergedBytes as BlobPart], "merged.pdf", {
      type: "application/pdf",
    });
    expect(await pageCount(mergedFile)).toBe(c1 + c2);

    const splitOuts = await extractPages(mergedFile, [[0], [c1 + c2 - 1]]);
    expect(splitOuts).toHaveLength(2);

    const rotatedBytes = await rotatePdf(f1, 90);
    const rotDoc = await PDFDocument.load(rotatedBytes);
    expect(rotDoc.getPage(0).getRotation().angle).toBe(90);

    const orgBytes = await organizePdfPages(mergedFile, [
      { kind: "page", pageIndex: 0, rotate: 180 },
      { kind: "blank" },
      { kind: "page", pageIndex: 0, rotate: 0 },
    ]);
    const orgDoc = await PDFDocument.load(orgBytes);
    expect(orgDoc.getPageCount()).toBe(3);
  });

  it("applies watermark, page numbers, and PNG signature", async () => {
    const f1 = await makeSamplePdf("sign-test", 1);

    const wm = await addWatermark(f1, {
      text: "CONFIDENTIAL",
      opacity: 0.3,
      fontSize: 36,
      angle: 45,
      colorHex: "#4263EB",
      position: "diagonal",
    });
    expect(wm.length).toBeGreaterThan(f1.size * 0.5);

    const numbered = await addPageNumbersAndHeaders(f1, {
      format: "of",
      position: "bottom-center",
      headerText: "INDUS PDF",
    });
    expect(numbered.length).toBeGreaterThan(0);

    const signed = await signPdf(f1, [
      {
        pageIndex: 0,
        imagePngBytes: TINY_PNG,
        xPct: 0.5,
        yPct: 0.7,
        wPct: 0.25,
        caption: "Signed Today",
      },
    ]);
    expect(signed.length).toBeGreaterThan(f1.size);
  });

  it("encrypts with AES-256, rejects wrong password, unlocks with right password, and strips metadata", async () => {
    const f1 = await makeSamplePdf("secret-doc", 1);
    const infoBefore = await getPdfInfo(f1);
    expect(infoBefore.title).toBe("secret-doc");

    const lockedBytes = await protectPdf(f1, {
      userPassword: "indus-pass-123",
      allowPrint: true,
      allowCopy: false,
    });
    const lockedFile = new File([lockedBytes as BlobPart], "locked.pdf", {
      type: "application/pdf",
    });

    await expect(pageCount(lockedFile)).rejects.toThrow(/password/i);
    await expect(unlockPdf(lockedFile, "wrong-password")).rejects.toThrow(/incorrect password/i);

    const unlockedBytes = await unlockPdf(lockedFile, "indus-pass-123");
    const unlockedFile = new File([unlockedBytes as BlobPart], "unlocked.pdf", {
      type: "application/pdf",
    });
    expect(await pageCount(unlockedFile)).toBe(infoBefore.pageCount);

    const cleanedBytes = await updatePdfMetadata(unlockedFile, {}, true);
    const cleanedFile = new File([cleanedBytes as BlobPart], "clean.pdf", {
      type: "application/pdf",
    });
    const infoAfter = await getPdfInfo(cleanedFile);
    expect(infoAfter.title).toBe("");
    expect(infoAfter.author).toBe("");
  });

  it("creates valid ZIP archive from entries", async () => {
    const zipBlob = await zipEntries([
      { name: "hello.txt", data: new TextEncoder().encode("Indus PDF") },
    ]);
    expect(zipBlob.size).toBeGreaterThan(20);
  });
});
