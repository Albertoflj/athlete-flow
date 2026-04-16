import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import AdminCoachesView from "@/components/admin/AdminCoachesView";

export default function AdminCoachesPage() {
  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />
      <AdminCoachesView />
    </main>
  );
}
