import Link from "next/link";

export function NavBar() {
  return (
    <nav className="flex items-center gap-6 border-b border-neutral-300 px-6 py-3">
      <span className="font-bold">Smart Bin</span>
      <Link href="/" className="hover:underline">
        Bin
      </Link>
    </nav>
  );
}
