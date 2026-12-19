"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { MobileNav } from "@/components/MobileNav";

import { nav, currentSection } from "@/content/navigation";

export function Header() {
  const path = usePathname();
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="wordmark" href="/" aria-label="Arjan Singh Puniani home"><span>ASP</span><strong>Arjan Singh Puniani</strong></Link>
        <nav className="desktop-nav" aria-label="Primary navigation"><ul>{nav.map(([label, href]) => <li key={href}><Link href={href} aria-current={currentSection(path, href)}>{label}</Link></li>)}</ul></nav>
        <MobileNav />
      </div>
    </header>
  );
}
