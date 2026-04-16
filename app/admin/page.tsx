import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import AdminOverview from "@/components/admin/AdminOverview";

export default async function AdminPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session!.user as any;

  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />
      <AdminOverview user={{ name: user.name, email: user.email }} />
    </main>
  );
}
