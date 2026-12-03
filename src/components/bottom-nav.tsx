"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconAutoPay, IconHome, IconLive, IconReport, IconRequest } from "./icons";

const TABS = [
  { href: "/payments", label: "Home", Icon: IconHome },
  { href: "/payments/new", label: "Request", Icon: IconRequest },
  { href: "/payments/requests", label: "Live", Icon: IconLive },
  { href: "/payments/autopay", label: "AutoPay", Icon: IconAutoPay },
  { href: "/payments/reports", label: "Reports", Icon: IconReport },
];

/** Phone-only tab bar, like the app in the oneSEVEN Payments video. */
export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-navy/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-[560px] grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const on = href === "/payments" ? path === href : path === href || path.startsWith(href + "/");
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11.5px] ${on ? "text-ok" : "text-muted hover:text-ink"}`}>
                <Icon className="h-[22px] w-[22px]" />{label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
