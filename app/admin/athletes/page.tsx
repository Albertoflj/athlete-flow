import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import AdminAthletesView from "@/components/admin/AdminAthletesView";

export default function AdminAthletesPage() {
  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />
      <AdminAthletesView />
    </main>
  );
}
