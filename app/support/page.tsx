import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MemberPageHeader from "@/components/MemberPageHeader";
import { bimahHomeHref } from "@/lib/bimah-links";

const helpGroups = [
  {
    title: "Prayer",
    icon: "🙏",
    items: [
      { label: "Submit a prayer request", href: "/prayer/submit" },
      { label: "Pray with the community", href: "/prayer" },
      { label: "Review your prayer requests", href: "/prayer/my-requests" },
    ],
  },
  {
    title: "Bible Learning",
    icon: "📖",
    items: [
      { label: "Open Find", href: "/discover" },
      { label: "Open Learning Lab", href: "/learn" },
      { label: "Read devotions", href: "/library?type=devotional" },
      { label: "Go deeper with Bimah", href: bimahHomeHref() },
    ],
  },
  {
    title: "Community",
    icon: "♡",
    items: [
      { label: "Read testimonies", href: "/testimonies" },
      { label: "Share your testimony", href: "/testimonies/submit" },
      { label: "Read praise reports", href: "/praise" },
      { label: "Share a praise report", href: "/praise/submit" },
    ],
  },
  {
    title: "Account",
    icon: "👤",
    items: [
      { label: "Update your profile", href: "/profile" },
      { label: "Manage notification settings", href: "/settings" },
      { label: "Review notifications", href: "/notifications" },
      { label: "Send feedback", href: "/feedback" },
    ],
  },
];

const faqs = [
  {
    question: "Can I submit a prayer request anonymously?",
    answer: "Yes. The prayer submission flow includes privacy choices so you can decide how your request is displayed. Moderation and role-based access protections remain in place.",
  },
  {
    question: "Who can see my private information?",
    answer: "Public community areas display only information approved for publication. Private request details are limited to the member who submitted them and authorized administrators.",
  },
  {
    question: "How do I update or record an answered prayer?",
    answer: "Open My Prayer Requests from the Prayer page to review your request, make an update, or mark it answered.",
  },
  {
    question: "Where did Bible Trivia, Devotions, and Bible Study go?",
    answer: "They are part of the signed-in L&F experience. Open Find for clear links to studies, devotionals, Bible learning, prayer, community, gatherings, and account tools. Learning Lab contains Bible Trivia, Language Insights, Memory Verses, and L&F Studies. Bimah remains the deeper Bible-study experience and opens through the shared L&F account.",
  },
  {
    question: "Do I need a separate Bimah account?",
    answer: "No. Your Lost & Found account is the identity used for Bimah. Enter through Bimah and the platform will preserve where you were headed while completing the shared sign-in handoff.",
  },
  {
    question: "How do I report a bug or suggest a feature?",
    answer: "Use the feedback form below. Include what you were doing, what you expected, and what happened. Screenshots are helpful when available.",
  },
];

export default async function SupportPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fsupport");

  return (
    <main className="lfp-page">
      <MemberPageHeader eyebrow="Help & support" title="Find the next answer without hitting a dead end." description="Use the shortcuts and answers below to reach the right part of the platform." />

      <div className="lfp-shell py-10 sm:py-14">
        <section>
          <div className="max-w-3xl">
            <p className="lfp-eyebrow">Quick help</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Choose the area you need</h2>
            <p className="mt-3 text-lg leading-8 text-slate-600">Every link below leads to a currently available workflow.</p>
          </div>

          <div className="mt-7 grid gap-8 md:grid-cols-2">
            {helpGroups.map((group) => (
              <article key={group.title} className="border-t border-slate-200 pt-5">
                <div className="flex items-center gap-3">
                  <span className="text-xl" aria-hidden="true">{group.icon}</span>
                  <h3 className="text-xl font-black text-slate-950">{group.title}</h3>
                </div>
                <div className="mt-3 divide-y divide-slate-200">
                  {group.items.map((item) => (
                    <Link key={item.href + item.label} href={item.href} className="group flex min-h-11 items-center justify-between gap-3 py-3 font-bold text-slate-700 transition hover:text-blue-900">
                      <span>{item.label}</span>
                      <span className="text-blue-800 transition group-hover:translate-x-1" aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <div className="max-w-3xl">
            <p className="lfp-eyebrow">Frequently asked questions</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Common questions</h2>
          </div>

          <div className="mt-7 divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq) => (
              <details key={faq.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-black text-slate-950">
                  <span>{faq.question}</span>
                  <span className="text-2xl text-blue-700 transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-4xl leading-8 text-slate-600">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-14 border-y border-slate-200 py-6 sm:py-8">
          <div className="grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-700">Still need help?</p>
              <h2 className="mt-3 text-3xl font-black">Tell us what happened.</h2>
              <p className="mt-3 max-w-2xl leading-7 text-slate-600">Use the existing feedback workflow for account help, bug reports, unclear wording, or feature suggestions. Include the page and action involved whenever possible.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/feedback" className="lfp-button lfp-button-primary">Send feedback</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
