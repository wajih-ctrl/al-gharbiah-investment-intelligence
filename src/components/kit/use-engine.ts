"use client";

import { useParams } from "next/navigation";
import { useApp } from "@/lib/store";

/** Engine of the project the current page belongs to (null outside project pages). */
export function usePageEngine() {
  const params = useParams<{ id?: string }>();
  const id = params?.id;
  return useApp((s) => (id ? (s.projects.find((p) => p.id === id)?.engine ?? null) : null));
}
