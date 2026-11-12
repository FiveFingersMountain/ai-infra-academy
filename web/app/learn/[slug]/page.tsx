"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, tokenStore, type PlayInfo } from "@/lib/client-api";
import type { CourseDetail } from "@/lib/api";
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastReport = useRef(0);

  // load course outline
  useEffect(() => {
    let active = true;
    setCourse(null); setCourseError(""); setPlay(null); setCurrentLessonId(null);
    api<CourseDetail>(`/courses/${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setCourse(data); })
      .catch((e) => { if (active) setCourseError(e.message); });
    return () => { active = false; };
  }, [slug]);

  const allLessons =
    course?.chapters.flatMap((ch) =>
      ch.lessons.map((l) => ({ ...l, chapterTitle: ch.title }))
    ) ?? [];

  // default lesson from query param or first
  useEffect(() => {
    if (allLessons.length === 0) return;
    const wanted = params.get("lesson");
    const found = wanted ? allLessons.find((l) => l.id === Number(wanted)) : null;
    setCurrentLessonId((found ?? allLessons.find((l) => l.is_free_preview) ?? allLessons[0]).id);
  }, [course, params]);

  // resolve play info whenever the lesson changes
  useEffect(() => {
    if (currentLessonId == null) return;
    let active = true;
    setError("");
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
  }, [play, currentLessonId]);

  const isTextLesson = Boolean(play && play.content_md);
  const markTextDone = useCallback(() => {
    if (!play || !tokenStore.get()) return;
    api("/learning/progress", {
      method: "POST",
      body: JSON.stringify({ lesson_id: play.lesson_id, position_s: 1, duration_s: 1 }),
    }).catch(() => undefined);
  }, [play]);

  if (courseError) return <p className="empty-hint" role="alert">课程加载失败：{courseError} <Link href="/courses">返回课程列表</Link></p>;
  if (!course) return <p className="empty-hint">加载中…</p>;

  const currentIndex = allLessons.findIndex((l) => l.id === currentLessonId);
  const current = allLessons[currentIndex];

  return (
    <div className="container player-layout" style={{ padding: "32px 24px" }}>
      <div className="player-main">
        <h2 style={{ marginBottom: 4 }}>{course.title}</h2>
        <p style={{ color: "var(--text-dim)", fontSize: 14, marginBottom: 16 }}>
          {current?.chapterTitle} · {current?.title}
        </p>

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
              <button className="btn btn-primary" onClick={markTextDone}>✅ 标记本节已完成</button>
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
        <h3 style={{ fontSize: 16, marginBottom: 14 }}>课程目录</h3>
        {course.chapters.map((chapter) => (
          <div key={chapter.id} style={{ marginBottom: 18 }}>
            <div className="chapter-title">{chapter.title}</div>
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
                <span className="duration">{fmt(lesson.duration_s)}</span>
              </button>
            ))}
          </div>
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
