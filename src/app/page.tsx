import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { createAuthOptions } from "@/lib/auth";
import DriveApp from "@/components/DriveApp";

export default async function Home() {
  const session = await getServerSession(createAuthOptions());

  if (!session) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen">
      <DriveApp nickname={session.user?.name || ""} />
    </main>
  );
}
