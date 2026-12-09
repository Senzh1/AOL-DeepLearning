"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
  /** Defaults to the build-time env value; overridable for tests. */
  susFormUrl?: string;
}

const PAGES = [
  { href: "/", label: "Bin" },
  { href: "/statistik", label: "Statistik" },
] as const;

export function NavBar({ susFormUrl = process.env.NEXT_PUBLIC_SUS_FORM_URL ?? "" }: Props) {
  const pathname = usePathname();
  const formUrl = susFormUrl.trim();

  return (
    <nav className="flex items-center gap-6 border-b border-neutral-300 px-6 py-3">
      <span className="font-bold">♻ Smart Bin</span>
      {PAGES.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline"
        >
          {label}
        </Link>
      ))}
      {formUrl && (
        <a
          href={formUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto rounded border border-blue-600 px-3 py-1 text-blue-700 hover:bg-blue-50"
        >
          Isi Kuesioner
        </a>
      )}
    </nav>
  );
}
