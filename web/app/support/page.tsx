import { Suspense } from "react";
import Link from "next/link";
import { directoryEntries } from "@/lib/course-directory";
import { RequestForm } from "./request-form";

export const metadata = {
    title: "客服与课程咨询",
    description: "咨询 HoBel 选课、训战营班期、企业试点、课程访问及订单售后。",
};

const courses = directoryEntries.map(({ href, title }) => ({ slug: href.split("/").at(-1)!, title }));

export default function SupportPage() {
    const email = process.env.ACADEMY_CONTACT_EMAIL?.trim();
    const wechat = process.env.ACADEMY_CONTACT_WECHAT?.trim();
    return (
        <div className="container hb-section">
            <h1>客服与课程咨询</h1>
            <p>可咨询选课、班期和团队试点，也可反馈登录、付款或资料下载问题。</p>
            <div className="ds-action-row hb-section">
                <Link className="hb-text-link" href="/courses#course-directory">查找课程 →</Link>
                <Link className="hb-text-link" href="/teams#team-materials">查看团队试点材料 →</Link>
                <Link className="hb-text-link" href="/purchase-guide">购买与服务说明 →</Link>
            </div>
            <section id="request" className="hb-section" aria-labelledby="support-request-title">
                <div className="hb-section-title"><h2 id="support-request-title">提交人工工单</h2></div>
                <Suspense fallback={<p role="status">正在加载工单表单…</p>}>
                    <RequestForm courses={courses} email={email} wechat={wechat} />
                </Suspense>
            </section>
        </div>
    );
}
