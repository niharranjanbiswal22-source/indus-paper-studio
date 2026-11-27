import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

const EXPECTED_ROUTES = [
  "/",
  "/tools",
  "/documents",
  "/view",
  "/auth",
  "/settings",
  "/images-to-pdf",
  "/scanner",
  "/text-to-pdf",
  "/merge",
  "/split",
  "/rotate",
  "/organize",
  "/compress",
  "/pdf-to-images",
  "/sign",
  "/watermark",
  "/protect",
  "/ocr",
  "/privacy",
  "/terms",
];

describe("App routing", () => {
  it.each(EXPECTED_ROUTES)("matches route %s instead of falling back to root", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
