import { notFound } from "next/navigation";
import { connection } from "next/server";
import { lang } from "next/root-params";
import { localized } from "@egc/shared/i18n.js";
import { registrationFull, registrationOpen } from "@egc/shared/validation.js";
import PageHeader from "@/components/PageHeader";
import PaymentNotice from "@/components/PaymentNotice";
import SubmissionForm from "@/components/SubmissionForm";
import { ruleSections } from "@/components/Rules";
import { getContent } from "@/lib/content";
import { registerEvent } from "@/lib/submissions";
import { alternates } from "@/lib/seo";
import { getDictionary } from "../../../dictionaries";

export { generateStaticParams } from "../page";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const dict = await getDictionary();

  return {
    title: dict.content.signup,
    alternates: alternates(await lang(), `/events/${slug}/register`),
    robots: { index: false, follow: true },
  };
}

export default async function RegistrationPage({ params }) {
  await connection();
  const { slug } = await params;
  const { rows, unavailable } = await getContent("events");
  const dict = await getDictionary();
  const locale = await lang();
  const event = rows.find((item) => item.slug === slug);

  if (unavailable) {
    return <main className="p-12"><p role="status">{dict.content.unavailable}</p></main>;
  }

  if (!event) {
    notFound();
  }

  // The rules stay on the event page; the consent checkbox links to its rules tab.
  const rulesHref = ruleSections(localized(event, "rules", locale)).length ? `/${locale}/events/${event.slug}#rules` : null;

  return (
    <main>
      <PageHeader ghost={dict.content.signup} title={localized(event, "title", locale)} intro={dict.content.signup} />
      <div className="mx-auto max-w-3xl space-y-10 px-6 pb-24">
        {registrationOpen(event) && registrationFull(event) && (
          <p role="status" className="border border-accent bg-panel p-5 font-bold">{dict.content.fullNotice}</p>
        )}
        {registrationOpen(event) && (
          <p className="border-l-4 border-accent pl-4 font-bold">{dict.content.studentCard}</p>
        )}
        {registrationOpen(event) && event.allow_any_email && (
          <section className="space-y-4">
            <p className="font-bold">{dict.content.studentsOnly}</p>
            <p>{dict.content.esisaFree}</p>
            <PaymentNotice labels={dict.content} />
          </section>
        )}
        {registrationOpen(event) ? (
          <SubmissionForm action={registerEvent.bind(null, event.id)} locale={locale} labels={dict.content} rankLabels={dict.register.ranks} event={event} rulesHref={rulesHref} />
        ) : <p role="status">{dict.content.closed}</p>}
      </div>
    </main>
  );
}
