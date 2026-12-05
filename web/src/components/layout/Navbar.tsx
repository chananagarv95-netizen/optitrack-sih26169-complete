"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import { Crosshair, Radar, BookOpen, Menu, X, Compass, Film } from "lucide-react";
import OptiTrackLogo from "@/components/brand/OptiTrackLogo";
import { ScanLine } from "@/components/ui/fx";

const navLinks = [
  { href: "/", icon: <Radar size={15} />, text: "Mission" },
  { href: "/dashboard", icon: <Crosshair size={15} />, text: "Mission Control" },
  { href: "/research", icon: <BookOpen size={15} />, text: "Methodology" },
  { href: "/benchmark", icon: <Film size={15} />, text: "Benchmark" },
  { href: "/guide", icon: <Compass size={15} />, text: "Guide" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  if (pathname === "/") return null;

  return (
    <MotionConfig reducedMotion="user">
    <nav className="fixed top-0 left-0 w-full z-50 border-b border-white/[0.06] bg-[#05070f]/70 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/25 to-transparent" />
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <OptiTrackLogo height={34} priority />
            <span className="font-orbitron font-bold text-lg tracking-[0.12em] text-star-white">
              OPTI<span className="text-plasma-blue">TRACK</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono tracking-[0.16em] text-star-white/35 border-l border-white/10 pl-2.5">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lock-green shadow-[0_0_8px_rgba(0,255,136,0.8)]" />
              SIH26169
            </span>
          </Link>

          <div className="hidden lg:block">
            <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02] p-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  href={link.href}
                  icon={link.icon}
                  text={link.text}
                  active={pathname === link.href}
                />
              ))}
            </div>
          </div>

          <button
            className="lg:hidden p-2 rounded-lg text-star-white/80 hover:text-plasma-blue hover:bg-white/5 transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0"><ScanLine /></div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-white/5 bg-space-dark/95 backdrop-blur-xl">
          <div className="px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  pathname === link.href
                    ? "text-plasma-blue bg-plasma-blue/10 border border-plasma-blue/20"
                    : "text-star-white/80 hover:text-plasma-blue hover:bg-white/5"
                }`}
              >
                {link.icon}
                {link.text}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
    </MotionConfig>
  );
}

function NavLink({
  href,
  icon,
  text,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  text: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13px] font-medium tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70 ${
        active
          ? "text-cyan-100"
          : "text-star-white/65 hover:text-star-white hover:bg-white/[0.04]"
      }`}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          aria-hidden
          className="absolute inset-0 rounded-md border border-cyan-300/30 bg-cyan-300/[0.08] shadow-[0_0_18px_-6px_rgba(103,232,249,0.6)]"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        >
          <span className="absolute inset-x-3 -bottom-px h-px bg-gradient-to-r from-transparent via-cyan-300 to-transparent" />
        </motion.span>
      )}
      <span className="relative flex items-center gap-1.5">
        {icon}
        {text}
      </span>
    </Link>
  );
}
