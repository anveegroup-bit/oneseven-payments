import { Logo, OS } from "@/components/ui";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-6 py-5 text-sm text-muted-2">
          <span className="flex items-center gap-2">Billing by <Logo className="h-6" /></span>
          <span>Secure payment page · <OS /> never asks for your UPI PIN</span>
        </div>
      </footer>
    </div>
  );
}
