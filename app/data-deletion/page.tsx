import { approvedLfpPrivacyDate } from "@/lib/lfp-privacy-publication.mjs";
import type { Metadata } from "next";
import { PrivacyContact, SocialPrivacyPage } from "../../components/SocialPrivacyPage";

export const metadata: Metadata = {
  title: "Request data deletion",
  description: "How to contact The Lost and Found Project about deleting data.",
};

export default function DataDeletion() {
  return (
    <SocialPrivacyPage title="Request data deletion">
      <section>
        <h2>Send a request</h2>
        <p>Email <PrivacyContact /> with the subject “Data deletion request.” Tell us what you want removed and whether it relates to your L&F login, Facebook, or Instagram. Don’t send passwords, verification codes, or access tokens. We may need to verify that you are authorized to make the request.</p>
      </section>
      <section>
        <h2>Deleting an L&amp;F login is separate</h2>
        <p>Only choose “Delete My Account” in <a className="underline underline-offset-4" href="/account">Account</a> if you want to permanently delete your sign-in. If you also use that sign-in for Bimah, you could lose access there. Deleting your sign-in does not automatically remove outreach drafts, artwork records, or approval history. For a Facebook- or Instagram-only request, or to remove specific information while keeping your sign-in, email us instead.</p>
      </section>
      <section>
        <h2>Content already on Facebook or Instagram</h2>
        <p>Deleting an L&amp;F account doesn’t remove posts from Meta. If your request concerns a post from our ministry, include a link to it so we can identify what you’re asking about.</p>
      </section>
      <p>Read our <a className="underline underline-offset-4" href="/social-privacy">Facebook and Instagram privacy notice</a>.</p>
      {approvedLfpPrivacyDate()&&<p>Read the full <a href="/privacy" className="underline underline-offset-4">L&amp;F App Privacy Policy</a>.</p>}
    </SocialPrivacyPage>
  );
}
