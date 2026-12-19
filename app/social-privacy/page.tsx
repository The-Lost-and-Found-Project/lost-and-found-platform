import { approvedLfpPrivacyDate } from "@/lib/lfp-privacy-publication.mjs";
import type { Metadata } from "next";
import { PrivacyContact, SocialPrivacyPage } from "../../components/SocialPrivacyPage";

export const metadata: Metadata = {
  title: "Facebook and Instagram privacy",
  description: "How The Lost and Found Project handles information in its social publishing workflow.",
};

export default function SocialPrivacy() {
  return (
    <SocialPrivacyPage title="Facebook and Instagram privacy">
      <p>This notice covers the social publishing workspace operated by The Lost and Found Project. It does not cover every part of our ministry app.</p>
      <section>
        <h2>What the workspace keeps</h2>
        <p>Authorized staff can prepare captions and artwork for review. The workspace records staff account identifiers, draft changes, and approval activity. Artwork is stored privately and shared in the app only through its access controls.</p>
      </section>
      <section>
        <h2>What goes to Meta</h2>
        <p>Direct publishing from the workspace is not enabled. If a staff member separately publishes an approved post through Meta Business Suite, Meta receives the content the staff member submits. Staff do not connect their personal social accounts through this workspace.</p>
      </section>
      <section>
        <h2>Privacy and deletion requests</h2>
        <p>Contact <PrivacyContact /> or read the <a className="underline underline-offset-4" href="/data-deletion">data deletion instructions</a>.</p>
      </section>
      {approvedLfpPrivacyDate()&&<p>Read the full <a href="/privacy" className="underline underline-offset-4">L&amp;F App Privacy Policy</a>.</p>}
    </SocialPrivacyPage>
  );
}
