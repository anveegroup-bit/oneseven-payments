import { AppLockup, OS } from "@/components/ui";
import { demoMode } from "@/lib/pay";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {demoMode() && <p className="bg-amber-400/15 px-4 py-2 text-center text-sm text-amber-200">Demo site: payments here are simulated and no money moves.</p>}
      <header className="mx-auto w-full max-w-md px-4 pt-6"><AppLockup appKey="payments" name="Payments" size="sm" /></header>
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-6 sm:px-6">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto max-w-md px-6 py-5 text-center text-sm text-muted-2">
          Secure payment page · <OS /> never asks for your UPI PIN
          <p className="mt-1 text-xs">UPI payments are subject to NPCI rules and bank and app support.</p>
        </div>
      </footer>
    </div>
  );
}
