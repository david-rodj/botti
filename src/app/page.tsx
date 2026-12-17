import { Dashboard } from "@/components/dashboard";
import { dashboardData } from "@/lib/queries";

export default function Home() {
  return <Dashboard data={dashboardData} />;
}
