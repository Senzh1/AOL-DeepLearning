"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { CameraIcon, ChartIcon, FormIcon } from "@/components/ui/icons";

interface Props {
  /** Defaults to the build-time env value; overridable for tests. */
  susFormUrl?: string;
}

const PAGES: readonly { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { href: "/", label: "Bin", Icon: CameraIcon },
  { href: "/statistik", label: "Statistik", Icon: ChartIcon },
];

const ITEM =
  "flex flex-col items-center gap-1 rounded-[10px] px-2 py-2 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-neutral-50 hover:text-ink md:w-14";

export function NavBar({ susFormUrl = process.env.NEXT_PUBLIC_SUS_FORM_URL ?? "" }: Props) {
  const pathname = usePathname();
  const formUrl = susFormUrl.trim();

  return (
    <nav className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-white px-3 py-2 md:h-screen md:w-[76px] md:shrink-0 md:flex-col md:border-b-0 md:border-r md:px-0 md:py-4">
      <span className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-ink text-sm font-bold text-white md:mb-4 md:mr-0">
        <span aria-hidden>SB</span>
        <span className="sr-only">♻ Smart Bin</span>
      </span>
      {PAGES.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={`${ITEM} aria-[current=page]:bg-anorg-soft aria-[current=page]:text-anorg`}
        >
          <Icon className="h-5 w-5" />
          {label}
        </Link>
      ))}
      {formUrl && (
        <a
          href={formUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Isi Kuesioner"
          className={`${ITEM} ml-auto md:ml-0 md:mt-auto`}
        >
          <FormIcon className="h-5 w-5" />
          Kuesioner
        </a>
      )}
    </nav>
  );
}
