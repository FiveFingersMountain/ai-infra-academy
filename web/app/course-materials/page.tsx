import Link from "next/link";
import { CoursePoster, PosterDownload } from "@/app/components/course-poster";
import { appliedPosters, campPosters, courseMaps, professionalPosters } from "@/lib/course-posters";
import { learningPaths } from "@/lib/learning-paths";

export const metadata = {
    title: "课程海报与路线图",
    description: "查看、下载 HoBel 入门训战营宣传海报、应用项目介绍、工程课程图与三级课程地图。",
};

const posterGroups = [
    { id: "applied", title: "应用级项目海报", items: appliedPosters },
    { id: "professional", title: "专业级课程与工程路线图", items: professionalPosters },
];

export default function CourseMaterialsPage() {
    return (
        <div className="ax-page paths-catalog hb-materials">
            <header className="hb-brand-stage hb-materials-heading">
                <div className="container">
                    <h1>课程海报与路线图</h1>
                    <p>选课时看课程地图，做团队介绍时可以下载原图。当前班期、价格及服务安排以课程页为准。</p>
                    <nav className="hb-heading-links" aria-label="海报分类">
                        <a href="#course-maps">三级课程地图</a>
                        <a href="#beginner">入门训战营</a>
                        <a href="#applied">应用项目</a>
                        <a href="#professional">专业工程</a>
                        <Link href="/courses#course-directory">返回选课 →</Link>
                    </nav>
                </div>
            </header>

            <section className="container hb-section" id="course-maps" aria-labelledby="hb-maps-title">
                <div className="hb-section-title"><h2 id="hb-maps-title">三级课程地图</h2></div>
                <div className="hb-poster-catalogue hb-route-posters">
                    {learningPaths.map((level) => {
                        const poster = courseMaps[level.id];
                        return (
                            <article className="hb-poster-card" key={level.id} data-track={level.id}>
                                <CoursePoster poster={poster} sizes="(max-width: 680px) 78vw, 230px" />
                                <div className="hb-poster-card-info">
                                    <h3>{poster.title}</h3>
                                    <p>{level.title}</p>
                                    <div className="hb-poster-card-links">
                                        <PosterDownload poster={poster} />
                                        <Link className="hb-text-link" href={`/courses?track=${level.id}#course-directory`}>选课 →</Link>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="container hb-section" id="beginner" aria-labelledby="hb-camp-posters-title">
                <div className="hb-section-title">
                    <div><h2 id="hb-camp-posters-title">入门训战营宣传海报</h2><p>每个方向都有课程介绍、三天学习安排和课程方向图。</p></div>
                </div>
                <div className="hb-camp-posters">
                    {campPosters.map((camp) => (
                        <article className="hb-camp-poster-card" key={camp.slug}>
                            <h3>{camp.title}</h3>
                            <p>{camp.result}</p>
                            <div className="hb-campaign-pair">
                                {camp.posters.map((poster) => <figure key={poster.src}>
                                    <CoursePoster poster={poster} description={camp.title} sizes="(max-width: 520px) 42vw, 160px" />
                                    <figcaption><span>{poster.title}</span><PosterDownload poster={poster} description={camp.title} /></figcaption>
                                </figure>)}
                            </div>
                            <div className="hb-poster-card-links">
                                <PosterDownload poster={camp.cover} description={camp.title}>下载课程方向图</PosterDownload>
                                <Link className="hb-text-link" href={camp.href}>看课程与班期 →</Link>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            {posterGroups.map((group) => (
                <section className="container hb-section" id={group.id} aria-labelledby={`hb-posters-${group.id}`} key={group.id}>
                    <div className="hb-section-title"><h2 id={`hb-posters-${group.id}`}>{group.title}</h2></div>
                    <div className="hb-poster-catalogue">
                        {group.items.map((item) => (
                            <article className="hb-poster-card" key={item.href} data-track={group.id}>
                                <CoursePoster poster={item.poster} description={item.title} sizes="(max-width: 520px) 41vw, 185px" />
                                <div className="hb-poster-card-info">
                                    <h3>{item.title}</h3>
                                    <div className="hb-poster-card-links">
                                        <PosterDownload poster={item.poster} description={item.title} />
                                        <Link className="hb-text-link" href={item.href}>查看课程或路线 →</Link>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
