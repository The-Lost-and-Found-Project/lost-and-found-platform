import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import ManualSections, { ManualSection } from "@/components/ManualSections";

const sections: ManualSection[] = [
  {
    title: "Prayer Moderation",
    paragraphs: [
      "Prayer Care is the internal admin-only view of member requests and public visitor submissions. Private member requests are visible only to administrators. Requests are never assigned to individual members. Review actions are read-only until an audit history is available.",
    ],
  },
  {
    title: "Manage Users",
    paragraphs: [
      "Keep normal accounts as Community Members. Grant Community Admin only when a person needs moderation and account-management access. Account deactivation is reversible; deletion is permanent.",
      "You can preview the app as a Community Member from your own Profile page for training or troubleshooting.",
    ],
  },
  {
    title: "Content",
    paragraphs: [
      "Delete testimonies or praise reports that need to come down — for example, at a member's request, or if something needs to be removed for any other reason.",
    ],
  },
  {
    title: "Analytics",
    paragraphs: [
      "Track growth and engagement — new members, prayer requests, testimonies, and praise reports — with both all-time totals and a recent-range view.",
    ],
  },
  {
    title: "Feedback",
    paragraphs: [
      "Every message members send through Contact Us on the Help page lands here.",
    ],
  },
  {
    title: "Automatic Emails & Notifications",
    paragraphs: [
      "Prayer requests are stored in the L&F database and reviewed in the internal Prayer Care queue. The new admin alert is enabled by a database migration; the retired assignment reminder and Prayer Care digest jobs no longer run.",
    ],
  },
];

export default async function AdminManualPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fhelp%2Fmanual%2Fadmin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, preview_role")
    .eq("id", user.id)
    .single();
  const effectiveRole = getEffectiveRole(profile?.role, profile?.preview_role);

  if (effectiveRole !== "admin") {
    redirect("/help");
  }

  return (
    <ManualSections
      title="Admin Guide"
      intro="A quick reference for moderation, user management, and the rest of the admin tools."
      sections={sections}
    />
  );
}
