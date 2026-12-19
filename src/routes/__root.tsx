import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { applyTheme, loadSettings } from "../lib/settings-store";
import { isNativeCapacitor } from "../lib/firebase";
import { AuthProvider } from "../hooks/use-auth";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn&apos;t load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "INDUS PDF — Create, Convert, Edit, Protect" },
      {
        name: "description",
        content:
          "Your Documents. Your Control. Free, private all-in-one PDF tools that run on your device. Developed by Nihar Ranjan Biswal.",
      },
      { name: "author", content: "Nihar Ranjan Biswal" },
      { name: "theme-color", content: "#4263EB" },
      { property: "og:title", content: "INDUS PDF — Create, Convert, Edit, Protect" },
      {
        property: "og:description",
        content:
          "Your Documents. Your Control. Free, private all-in-one PDF tools that run on your device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/icon-1024.png", sizes: "1024x1024" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  if (typeof document !== "undefined" && document.getElementById("root")) {
    return <>{children}</>;
  }
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const stackRef = useRef<string[]>([router.state.location.pathname || "/"]);
  const poppingRef = useRef(false);

  useEffect(() => {
    applyTheme(loadSettings().theme);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSys = () => applyTheme(loadSettings().theme);
    media?.addEventListener?.("change", onSys);
    return () => media?.removeEventListener?.("change", onSys);
  }, []);

  useEffect(() => {
    const unsub = router.subscribe("onResolved", ({ toLocation }) => {
      const path = toLocation.pathname || "/";
      if (path === "/") {
        stackRef.current = ["/"];
        poppingRef.current = false;
        return;
      }
      if (poppingRef.current) {
        poppingRef.current = false;
        return;
      }
      const stack = stackRef.current;
      if (stack[stack.length - 1] !== path) {
        stack.push(path);
      }
    });

    if (!isNativeCapacitor()) return unsub;

    let cancelled = false;
    let removeListener: (() => Promise<void>) | undefined;

    void import("@capacitor/app").then(async ({ App }) => {
      if (cancelled) return;
      const handle = await App.addListener("backButton", () => {
        const backEvent = new CustomEvent("indus-back", { cancelable: true });
        window.dispatchEvent(backEvent);
        if (backEvent.defaultPrevented) return;

        const currentPath = router.state.location.pathname || "/";
        if (currentPath === "/") {
          void App.exitApp();
          return;
        }

        const stack = stackRef.current;
        if (stack.length > 1) {
          stack.pop();
          poppingRef.current = true;
          router.history.back();
          setTimeout(() => {
            if (poppingRef.current && router.state.location.pathname === currentPath) {
              poppingRef.current = false;
              stackRef.current = ["/"];
              void router.navigate({ to: "/", replace: true });
            }
          }, 120);
        } else {
          stackRef.current = ["/"];
          void router.navigate({ to: "/", replace: true });
        }
      });
      if (cancelled) {
        await handle.remove();
      } else {
        removeListener = () => handle.remove();
      }
    });

    return () => {
      cancelled = true;
      unsub();
      if (removeListener) void removeListener();
    };
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Outlet />
        <Toaster richColors position="bottom-center" />
      </AuthProvider>
    </QueryClientProvider>
  );
}
