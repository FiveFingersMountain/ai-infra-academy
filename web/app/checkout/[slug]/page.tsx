import Link from "next/link";
import { programs } from "@/lib/academy";
import { standardCourses } from "@/lib/course-standard";
import { legacyCampSlugs, legacyCampSupportHref } from "@/lib/support";
import { lesson as referenceLesson } from "@/lib/trustworthy-lesson";
import CheckoutClient from "./checkout-client";

export function generateStaticParams() {
  const slugs = new Set<string>();
  for (const p of programs) slugs.add(p.slug);
  for (const c of standardCourses) slugs.add(c.slug);
  slugs.add(referenceLesson.courseSlug);
  for (const slug of legacyCampSlugs) slugs.add(slug);
  return [...slugs].map((slug) => ({ slug }));
}

export default async function CheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const contact = legacyCampSupportHref(slug);
  if (contact) return (
    <section className="container hb-section">
      <h1>训战营班期咨询</h1>
      <p>请先向运营确认开班安排、课程费用和报名方式。</p>
      <Link className="btn btn-primary" href={contact}>提交班期咨询 →</Link>
    </section>
  );
  return <CheckoutClient />;
}
