import { redirect } from "next/navigation";
import { canManage, requireSession } from "@/lib/auth";
import { RequestWizard } from "@/components/request-wizard";

export const metadata = { title: "Request payment · Payments" };

export default async function NewRequest() {
  const s = await requireSession({ app: "payments" });
  if (!canManage(s.role)) redirect("/payments?notice=denied");
  return <RequestWizard />;
}
