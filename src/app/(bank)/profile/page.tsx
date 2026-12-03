import { requireUser } from "@/lib/current";
import { PageHeader } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader kicker="Demo profile" title="Profile settings" text="Update the name, city, and mobile number stored for this simulated profile. Email identifies the demo login and stays fixed." />
      <ProfileForm fullName={user.fullName} city={user.city} phone={user.phone} email={user.email} />
    </>
  );
}
