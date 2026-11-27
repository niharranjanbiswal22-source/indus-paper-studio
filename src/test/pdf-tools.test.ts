import { describe, it, expect } from "vitest";
import { parseRanges, fitBox } from "@/lib/pdf-tools";
describe("parseRanges", () => {
  it("parses ranges to 0-based groups", () => expect(parseRanges("1-3, 5", 5)).toEqual([[0, 1, 2], [4]]));
  it("rejects pages beyond the document", () => expect(() => parseRanges("4-9", 5)).toThrow());
});
it("fitBox keeps aspect ratio", () => expect(fitBox(200, 100, 100, 100)).toEqual({ width: 100, height: 50 }));
