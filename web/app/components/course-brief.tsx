import Link from "next/link";
import type { CourseBrief as Brief } from "@/lib/course-directory";

export function CourseBrief({ brief }: { brief: Brief }) {
    return (
        <section className="container hb-course-brief" id="course-overview" aria-labelledby="course-brief-title">
            <div className="hb-section-title">
                <h2 id="course-brief-title">先看课程成果与要求</h2>
                <span>{brief.status}</span>
            </div>
            <dl className="hb-brief-grid">
                <div><dt>学完能交</dt><dd>{brief.result}</dd></div>
                <div><dt>开始前需要</dt><dd>{brief.prerequisite}</dd></div>
                <div><dt>怎么学</dt><dd>{brief.method}</dd></div>
            </dl>
            <div className="hb-actions">
                {brief.sample && <Link className="btn btn-primary" href={brief.sample.href}>{brief.sample.label} <span aria-hidden="true">→</span></Link>}
                {brief.review && <Link className="hb-text-link" href={brief.review.href}>{brief.review.label} <span aria-hidden="true">→</span></Link>}
            </div>
        </section>
    );
}
