"use client";
// Old vocabulary pages now live in the vocabulary space: they redirect (old links and bookmarks keep working).
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui";

export function Redirect({ to, before }: { to: (params: URLSearchParams) => string; before?: () => Promise<unknown> }) {
  const router = useRouter();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    (before ? before() : Promise.resolve()).finally(() => router.replace(to(params)));
  }, [router, to, before]);
  return (
    <div className="flex justify-center py-20 text-ink-500">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
