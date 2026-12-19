"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { nav, currentSection } from "@/content/navigation";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const handleKeys = (event: KeyboardEvent) => {
      // WebKit can move straight to browser chrome after the last link.
      if (event.key === "Tab" && !event.shiftKey && event.target === menuRef.current?.lastElementChild) {
        const main = document.getElementById("main");
        if (main) {
          event.preventDefault();
          setOpen(false);
          main.focus();
        }
      }
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const dismiss = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && !menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const wide = window.matchMedia("(min-width: 801px)");
    const resize = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", resize);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", handleKeys);
    return () => {
      wide.removeEventListener("change", resize);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", handleKeys);
    };
  }, [open]);

  return (
    <div className="mobile-nav">
      <button ref={buttonRef} className="menu-button" type="button" aria-expanded={open} aria-controls={open ? "mobile-menu" : undefined} aria-label={`${open ? "Close" : "Open"} navigation`} onClick={() => setOpen((value) => !value)}>
        <span aria-hidden="true">{open ? "Close" : "Menu"}</span>
      </button>
      {open && (
        <nav ref={menuRef} id="mobile-menu" className="mobile-menu" aria-label="Mobile navigation">
          {nav.map(([label, href]) => <Link key={href} href={href} aria-current={currentSection(pathname, href)} onClick={() => setOpen(false)}>{label}</Link>)}
        </nav>
      )}
    </div>
  );
}
