import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import AdminGroupsView from "@/components/admin/AdminGroupsView";

export default function AdminGroupsPage() {
  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />
      <AdminGroupsView />
    </main>
  );
}
