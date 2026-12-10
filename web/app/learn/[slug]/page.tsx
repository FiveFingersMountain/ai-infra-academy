"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, tokenStore, type PlayInfo, localCoursePreviewEnabled } from "@/lib/client-api";
import type { CourseDetail } from "@/lib/api";
import {lesson as referenceLesson} from "@/lib/trustworthy-lesson";
import {findProgram,units} from "@/lib/academy";
import {layersFor,coursePosition} from "@/lib/architecture";
import {LegacyCourseContext} from "@/app/components/course-standard";
import { Markdown } from "@/lib/markdown";

/**
 * Learning player page (client): fetches the course detail (public) then
 * resolves the current lesson through the play-permission API, which also
 * returns the signed VOD url and the resume position.
 *
 * The <video> element stands in for the Tencent VOD player in dev; in
 * production swap in the VOD web player SDK with the same play_url.
 */

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function Player() {
  const params = useSearchParams();
  const { slug } = useParams<{ slug: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [currentLessonId, setCurrentLessonId] = useState<number | null>(null);
  const [play, setPlay] = useState<PlayInfo | null>(null);
  const [error, setError] = useState("");
  const [courseError, setCourseError] = useState("");
  const [progressMessage, setProgressMessage] = useState("");
  const [savingProgress, setSavingProgress] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState("");
  const [localPreview,setLocalPreview]=useState<boolean|null>(null);
  useEffect(()=>{let active=true;localCoursePreviewEnabled().then(value=>{if(active)setLocalPreview(value);});return()=>{active=false;};},[]);
  const [outlineQuery,setOutlineQuery]=useState("");
  const [readingSize,setReadingSize]=useState("normal");
  const [focus,setFocus]=useState(false);
  useEffect(()=>{try{setReadingSize(localStorage.getItem("academy-reading-size")==="large"?"large":"normal");}catch{}},[]);
  function changeReadingSize(size:string){setReadingSize(size);try{localStorage.setItem("academy-reading-size",size);}catch{}}
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastReport = useRef(0);

  // load course outline
  useEffect(() => {
    if(localPreview===null)return;
    let active = true;
    setCourse(null); setCourseError(""); setPlay(null); setCurrentLessonId(null);
    api<CourseDetail>(`/courses/${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setCourse(data); })
      .catch((e) => { if (active) setCourseError(e.message); });
    return () => { active = false; };
  }, [slug,localPreview]);

  const allLessons =
    course?.chapters.flatMap((ch) =>
      ch.lessons.map((l) => ({ ...l, chapterTitle: ch.title }))
    ) ?? [];

  // default lesson from query param or first
  useEffect(() => {
    if (allLessons.length === 0) return;
    const wanted = params.get("lesson");
    const found = wanted ? allLessons.find((l) => l.id === Number(wanted) || (localPreview && l.db_lesson_id === Number(wanted))) : null;
    const wantedUnit=params.get("unit");
    const allowed=wantedUnit&&findProgram(slug)?.modules.some(m=>m.units.includes(wantedUnit));
    const fromUnit=allowed?allLessons.find(l=>l.title===units[wantedUnit!]?.title):null;
    setCurrentLessonId((found ?? fromUnit ?? (localPreview?allLessons[0]:allLessons.find((l) => l.is_free_preview)) ?? allLessons[0]).id);
  }, [course, params,localPreview,slug]);

  // resolve play info whenever the lesson changes
  useEffect(() => {
    if (currentLessonId == null) return;
    let active = true;
    setError("");
    setProgressMessage("");
    setPlay(null);
    lastReport.current = 0;
    api<PlayInfo>(`/learning/lessons/${currentLessonId}/play-url`)
      .then((info) => {
        if (!active) return;
        setPlay(info);
      })
      .catch((e) => {
        if (!active) return;
        setPlay(null);
        setError(e.message);
      });
    return () => { active = false; };
  }, [currentLessonId]);

  const reportProgress = useCallback((force = false) => {
    if(localPreview)return;
    const video = videoRef.current;
    if (!video || !play || play.lesson_id !== currentLessonId || !tokenStore.get()) return;
    if (!Number.isFinite(video.currentTime) || !Number.isFinite(video.duration)) return;
    const now = Date.now();
    if (!force && now - lastReport.current < 5000) return; // throttle 5s
    lastReport.current = now;
    api("/learning/progress", {
      method: "POST",
      body: JSON.stringify({
        lesson_id: play.lesson_id,
        position_s: Math.floor(video.currentTime),
        duration_s: Math.floor(video.duration || 0),
      }),
    }).catch(() => undefined);
  }, [play, currentLessonId,localPreview]);

  const isTextLesson = Boolean(play && play.content_md);
  const markTextDone = useCallback(async () => {
    if (!play) return;
    if(localPreview){setProgressMessage("本地调试阅读完成；未写入正式学习进度。");return;}
    if (!tokenStore.get()) { setProgressMessage("登录后可保存正式课程进度。"); return; }
    setSavingProgress(true); setProgressMessage("");
    try { await api("/learning/progress", {
      method: "POST",
      body: JSON.stringify({ lesson_id: play.lesson_id, position_s: 1, duration_s: 1 }),
    }); setProgressMessage("本节阅读进度已保存。继续完成实验，用交付物检查理解。");
    } catch (e) { setProgressMessage(e instanceof Error ? e.message : "进度保存失败，请重试"); }
    finally { setSavingProgress(false); }
  }, [play,localPreview]);

  async function downloadPack() {
    if(localPreview){
      const anchor=document.createElement("a");anchor.href=`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"}/learning/local-preview/${encodeURIComponent(slug)}/download`;document.body.appendChild(anchor);anchor.click();anchor.remove();setDownloadMessage("已交给浏览器下载本地调试资料。");return;
    }
    const token = tokenStore.get();
    if (!token) { setDownloadMessage("请登录后下载已购课程资料；公开起始包可在项目与交付页获取。"); return; }
    setDownloading(true); setDownloadMessage("");
    try {
      const link = await api<{url:string}>(`/learning/coursepack/${encodeURIComponent(slug)}/download-link`,{method:"POST"});
      const anchor = document.createElement("a");
      anchor.href=`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"}${link.url}`;
      anchor.referrerPolicy="no-referrer";document.body.appendChild(anchor);anchor.click();anchor.remove();
      setDownloadMessage(slug==="ai-infra-fieldguide" ? "已交给浏览器下载。完整资料包约 446 MB，请在浏览器下载列表查看进度。" : "已交给浏览器下载，完成情况请查看浏览器下载列表。");
    } catch (e) { setDownloadMessage(e instanceof Error ? e.message : "资料下载失败"); }
    finally { setDownloading(false); }
  }

  if (courseError) return <p className="empty-hint" role="alert">课程加载失败：{courseError} <Link href="/courses">返回课程列表</Link></p>;
  if (!course) return <p className="empty-hint">加载中…</p>;

  const currentIndex = allLessons.findIndex((l) => l.id === currentLessonId);
  const current = allLessons[currentIndex];
  const program=findProgram(slug);
  const filteredChapters=course.chapters.map(ch=>({...ch,lessons:ch.lessons.filter(l=>`${ch.title} ${l.title}`.toLowerCase().includes(outlineQuery.trim().toLowerCase()))})).filter(ch=>ch.lessons.length);
  const labChapter=slug===referenceLesson.courseSlug?referenceLesson.chapters.find(ch=>units[`p1-lab-${ch.id}`]?.title===current?.title):undefined;

  return (
    <div className="container player-layout" data-reading-size={readingSize} data-focus={focus} style={{ padding: "32px 24px" }}>
      <div className="player-main">
        <h2 style={{ marginBottom: 4 }}>{course.title}</h2>
        <p style={{ color: "var(--text-dim)", fontSize: 14, marginBottom: 16 }}>
          {current?.chapterTitle} · {current?.title}
        </p>

        <div className="cm-lesson-context"><Link href="/curriculum">六层课程地图 ↗</Link>{program&&<Link href={coursePosition(program).href}>{coursePosition(program).label}</Link>}{program&&layersFor(program.sku).map(l=><Link href={`/curriculum#${l.id}`} key={l.id}>{l.title} ↗</Link>)}<span>本课：地图 → 工作流 → 实验 → 验收</span></div>
        {play&&isTextLesson&&<div className="lp-reading-toolbar" aria-label="阅读设置"><span>阅读与练习 · {currentIndex+1} / {allLessons.length} 节</span><div><button aria-pressed={readingSize==="normal"} onClick={()=>changeReadingSize("normal")}>标准字号</button><button aria-pressed={readingSize==="large"} onClick={()=>changeReadingSize("large")}>大字号</button><button aria-pressed={focus} onClick={()=>setFocus(!focus)}>{focus?"退出专注":"专注阅读"}</button></div></div>}
        {play&&!labChapter&&!play.content_md.includes("```course-standard")&&<LegacyCourseContext slug={slug}/>}{labChapter&&<nav className="tl-lesson-nav" aria-label="可信压测实训章节"><Link href={`/courses/${slug}/lab`}>← 完整实训课</Link><span>第 {labChapter.id} / 08 章</span><div>{referenceLesson.chapters.map(ch=><Link href={`/learn/${slug}?unit=p1-lab-${ch.id}`} key={ch.id} aria-current={ch.id===labChapter.id?"step":undefined} title={ch.title}>{ch.id}</Link>)}</div></nav>}
        {error ? (
          <div className="player-blocked">
            <p>🔒 {error}</p>
            <p style={{ fontSize: 13.5, color: "var(--text-dim)" }}>
              若尚未购买，请先购买课程；播放失败时可重新选择章节，或联系课程管理员。
            </p>
            <Link href={`/checkout/${slug}`} className="btn btn-primary">购买课程</Link>
          </div>
        ) : !play ? (
          <p className="empty-hint" role="status">正在加载本节课程…</p>
        ) : isTextLesson ? (
          <article className="lesson-article">
            <Markdown source={play.content_md} />
            {(play.doc_url || play.code_repo_url) && (
              <div className="lesson-attachments">
                {play.doc_url && (
                  <a className="btn btn-ghost" href={`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"}/learning/materials/${slug}/${play.doc_url}`}>
                    ⬇️ 下载配套代码 {play.doc_url.split("/").pop()}
                  </a>
                )}
                {play.code_repo_url && (
                  <a className="btn btn-ghost" href={play.code_repo_url} target="_blank" rel="noreferrer">
                    🔗 源码仓库
                  </a>
                )}
              </div>
            )}
            <div style={{ marginTop: 24 }}>
              <button className="btn btn-primary" onClick={markTextDone} disabled={savingProgress}>{savingProgress ? "保存中…" : "标记本节已读"}</button>
              {progressMessage && <p className="ac-reading-status" role="status" style={{marginTop:12}}>{progressMessage}</p>}
            </div>
          </article>
        ) : !play.play_url ? (
          <p className="empty-hint">本节视频尚未上传，请先查看课程资料。</p>
        ) : (
          <video
            ref={videoRef}
            src={play?.play_url}
            controls
            playsInline
            onLoadedMetadata={() => {
              if (videoRef.current && play.resume_position_s > 0) videoRef.current.currentTime = play.resume_position_s;
            }}
            onTimeUpdate={() => reportProgress()}
            onPause={() => reportProgress(true)}
            onEnded={() => reportProgress(true)}
            onError={() => setError("视频暂时无法播放，请稍后重试或联系课程管理员")}
            style={{ width: "100%", aspectRatio: "16/9", background: "#000", borderRadius: 12 }}
          />
        )}

        {play && !isTextLesson && (
          <p style={{ marginTop: 10, fontSize: 13, color: "var(--text-dim)" }}>
            上次看到 {fmt(play.resume_position_s)}，已自动续播
          </p>
        )}

        <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
          <button
            className="btn btn-ghost"
            disabled={currentIndex <= 0}
            onClick={() => setCurrentLessonId(allLessons[currentIndex - 1].id)}
          >
            ← 上一节
          </button>
          <button
            className="btn btn-primary"
            disabled={currentIndex < 0 || currentIndex >= allLessons.length - 1}
            onClick={() => setCurrentLessonId(allLessons[currentIndex + 1].id)}
          >
            下一节 →
          </button>
        </div>
      </div>

      <aside className="player-aside">
        <Link href={`/courses/${slug}`} className="ac-text-link">← 课程目标与项目要求</Link>
        <button className="btn btn-ghost" style={{width:"100%",margin:"16px 0"}} onClick={downloadPack} disabled={downloading}>{downloading ? "准备资料中…" : "下载完整课程资料 ↓"}</button>
        {downloadMessage && <p className="ac-reading-status" role="status">{downloadMessage}</p>}
        <h3 style={{ fontSize: 16, marginBottom: 14 }}>课程目录</h3>
        <input className="lp-outline-search" aria-label="搜索本课章节" placeholder="搜索本课章节" value={outlineQuery} onChange={e=>setOutlineQuery(e.target.value)}/>
        {!filteredChapters.length&&<p className="ac-muted" role="status">没有匹配章节，换个关键词试试。</p>}
        {filteredChapters.map((chapter) => (
          <details key={chapter.id} className="cm-chapter-group" open={Boolean(outlineQuery.trim())||chapter.lessons.some(l=>l.id===currentLessonId)}>
            <summary>{chapter.title} · {chapter.lessons.length} 节</summary>
            {chapter.lessons.map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => setCurrentLessonId(lesson.id)}
                className={`lesson-item ${lesson.id === currentLessonId ? "active" : ""}`}
              >
                <span>
                  {lesson.is_free_preview && <span className="badge-free">试</span>}{" "}
                  {lesson.has_content && <span className="badge-free">文</span>}{" "}
                  {lesson.title}
                </span>
                <span className="duration">{lesson.duration_s?fmt(lesson.duration_s):"图文"}</span>
              </button>
            ))}
          </details>
        ))}
      </aside>
    </div>
  );
}

export default function LearnCoursePage() {
  return (
    <Suspense fallback={<p className="empty-hint">加载中…</p>}>
      <Player />
    </Suspense>
  );
}
