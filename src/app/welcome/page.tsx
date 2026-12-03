/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Welcome" };

/** First screen of the app, as in the oneSEVEN Payments video. */
export default async function Welcome() {
  if (await getSession()) redirect("/payments");
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(31,163,126,0.22),transparent_60%)]" />
      <img src="/icons/payments.svg" alt="" className="relative h-[110px] w-[104px] drop-shadow-[0_18px_40px_rgba(31,163,126,0.45)]" />
      <h1 className="relative mt-8 text-[clamp(30px,5vw,44px)] leading-tight">Welcome to <span className="os"><span className="o">one</span>SEVEN</span> Payments</h1>
      <p className="relative mt-3 text-xl text-muted">Collect payments faster with UPI</p>
      <div className="relative mt-10 w-full max-w-[360px] space-y-3">
        <Link href="/login/mobile" className="btn-primary w-full text-lg">Get started</Link>
        <Link href="/login" className="btn-secondary w-full">I have an email login</Link>
        <p className="pt-2 text-muted">New business? <Link className="link" href="/signup">Create an account</Link></p>
      </div>
      <p className="relative mt-12 max-w-[420px] text-xs text-muted-2">UPI payments are subject to NPCI rules and bank and app support.</p>
    </main>
  );
}
