import { requireSession, canAdmin } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { logout } from "../(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const groups = [
    ...(true
      ? [{
          title: "Payments",
          icon: "/icons/payments.svg",
          items: [
            { href: "/payments", label: "Home" },
            { href: "/payments/new", label: "Request payment" },
            { href: "/payments/requests", label: "Live payments" },
            { href: "/payments/autopay", label: "UPI AutoPay" },
            { href: "/payments/qr", label: "Show my QR" },
            { href: "/payments/reports", label: "Reconciliation" },
            { href: "/payments/settings", label: "Payment settings" },
          ],
        }]
      : []),
    {
      title: "Settings",
      items: [
        { href: "/settings/profile", label: "Your profile" },
        { href: "/settings/team", label: "Team" },
        ...(canAdmin(s.role) ? [{ href: "/settings/activity", label: "Activity log" }] : []),
      ],
    },
  ];
  return (
    <div className="min-h-full lg:flex">
      <Sidebar groups={groups} orgName={s.org.name} userName={s.user.name} role={s.role} logoutAction={logout} />
      <main className="min-w-0 flex-1 px-4 pt-7 pb-24 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
