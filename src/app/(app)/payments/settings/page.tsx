import { canAdmin, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { GST_STATES } from "@/lib/gst";
import { InfoForm } from "@/components/info-form";
import { OS, PageHeader } from "@/components/ui";
import { saveSettings } from "../actions";

export const metadata = { title: "Payment settings" };

export default async function PaymentSettings() {
  const s = await requireSession({ app: "payments" });
  const p = await db.billingProfile.findUnique({ where: { organizationId: s.org.id } });
  const admin = canAdmin(s.role);
  const v = (x?: string | null) => x ?? "";
  return (
    <>
      <PageHeader eyebrow={<><OS /> Payments</>} title="Payment settings" subtitle="Who gets paid. Shown on every payment page." />
      {!admin && <p className="mb-4 text-muted">Only owners and admins can change these.</p>}
      <InfoForm action={saveSettings} reset={false} className="max-w-3xl space-y-6">
        <fieldset disabled={!admin} className="space-y-6">
          <section className="card grid grid-cols-1 gap-4 p-[22px] sm:grid-cols-2">
            <h2 className="text-xl sm:col-span-2">Payee</h2>
            <div className="sm:col-span-2"><label className="label" htmlFor="legalName">Name payers will see *</label><input className="input" id="legalName" name="legalName" required defaultValue={v(p?.legalName) || s.org.name} /></div>
            <div><label className="label" htmlFor="gstin">GSTIN (optional)</label><input className="input uppercase" id="gstin" name="gstin" maxLength={15} defaultValue={v(p?.gstin)} /></div>
            <div>
              <label className="label" htmlFor="stateCode">State *</label>
              <select className="input" id="stateCode" name="stateCode" defaultValue={p?.stateCode ?? "27"} required>
                {GST_STATES.map((st) => <option key={st.code} value={st.code}>{st.code} · {st.name}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="city">City</label><input className="input" id="city" name="city" defaultValue={v(p?.city)} /></div>
            <div><label className="label" htmlFor="phone">Phone</label><input className="input" id="phone" name="phone" type="tel" defaultValue={v(p?.phone)} /></div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="email">Email for payment alerts</label>
              <input className="input" id="email" name="email" type="email" defaultValue={v(p?.email)} />
              <p className="mt-1 text-sm text-muted-2">We email this address when someone reports a payment.</p>
            </div>
          </section>
          <section className="card grid grid-cols-1 gap-4 p-[22px] sm:grid-cols-2">
            <h2 className="text-xl sm:col-span-2">How people pay you</h2>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="upiId">UPI ID</label>
              <input className="input" id="upiId" name="upiId" placeholder="business@okhdfcbank" defaultValue={v(p?.upiId)} />
              <p className="mt-1 text-sm text-muted-2">Shown as a QR code that any UPI app can scan.</p>
            </div>
            <div><label className="label" htmlFor="bankName">Bank name</label><input className="input" id="bankName" name="bankName" defaultValue={v(p?.bankName)} /></div>
            <div><label className="label" htmlFor="bankIfsc">IFSC</label><input className="input uppercase" id="bankIfsc" name="bankIfsc" maxLength={11} defaultValue={v(p?.bankIfsc)} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="bankAccount">Account number</label><input className="input" id="bankAccount" name="bankAccount" inputMode="numeric" defaultValue={v(p?.bankAccount)} /></div>
          </section>
          {admin && <button className="btn-primary">Save payment settings</button>}
        </fieldset>
      </InfoForm>
    </>
  );
}
