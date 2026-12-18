import Image from "next/image";
import Link from "next/link";
import { campPosters, type Poster } from "@/lib/course-posters";

const assetBase = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function CoursePoster({ poster, description, sizes }: { poster: Poster; description?: string; sizes: string }) {
    const title = description ? `${description} · ${poster.title}` : poster.title;
    return (
        <a className="hb-poster-image" href={assetBase + poster.src} target="_blank" rel="noopener noreferrer" aria-label={`打开原图 · ${title}（新窗口）`}>
            <Image src={poster.src} width={poster.width} height={poster.height} sizes={sizes} alt={title} />
        </a>
    );
}

export function PosterDownload({ poster, description, children = "下载原图" }: {
    poster: Poster; description?: string; children?: string;
}) {
    return <a className="hb-text-link" href={assetBase + poster.src} download>
        {children}<span className="sr-only"> · {description ? `${description} · ` : ""}{poster.title}</span> <span aria-hidden="true">↓</span>
    </a>;
}

export function CampaignShowcase() {
    const camp = campPosters.find(({ slug }) => slug === "workbuddy-camp")!;
    return (
        <section className="container hb-section" id="course-posters" aria-labelledby="hb-campaign-title">
            <div className="hb-campaign-showcase">
                <div className="hb-campaign-copy">
                    <p className="hb-eyebrow">课程海报</p>
                    <h2 id="hb-campaign-title">WorkBuddy 办公实战营</h2>
                    <p>两张海报分别介绍训练任务和三天学习安排。点图看完整内容，也可下载原图发给同事。</p>
                    <div className="hb-actions">
                        <Link className="btn btn-primary" href={camp.href}>看课程与班期 →</Link>
                        <Link href="/course-materials" className="hb-text-link">浏览全部课程海报 →</Link>
                    </div>
                </div>
                <div className="hb-campaign-pair">
                    {camp.posters.map((poster) => (
                        <figure key={poster.src}>
                            <CoursePoster poster={poster} description={camp.title} sizes="(max-width: 680px) 42vw, 190px" />
                            <figcaption><span>{poster.title}</span><PosterDownload poster={poster} description={camp.title} /></figcaption>
                        </figure>
                    ))}
                </div>
            </div>
        </section>
    );
}
