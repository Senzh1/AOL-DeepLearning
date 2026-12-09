import type { Kategori } from "./types";

/** Tailwind class sets per waste category; literal strings so Tailwind can see them. */
export const TONE: Record<Kategori, { text: string; bg: string; soft: string; border: string; outline: string }> = {
  Organik: { text: "text-org", bg: "bg-org", soft: "bg-org-soft", border: "border-org", outline: "outline-org" },
  Anorganik: {
    text: "text-anorg",
    bg: "bg-anorg",
    soft: "bg-anorg-soft",
    border: "border-anorg",
    outline: "outline-anorg",
  },
  B3: { text: "text-b3", bg: "bg-b3", soft: "bg-b3-soft", border: "border-b3", outline: "outline-b3" },
};
