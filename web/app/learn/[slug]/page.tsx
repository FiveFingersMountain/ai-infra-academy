"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, tokenStore, type PlayInfo } from "@/lib/client-api";
import type { CourseDetail } from "@/lib/api";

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
  const slug = window.location.pathname.split("/").pop() ?? "";
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [currentLessonId, setCurrentLessonId] = useState<number | null>(null);
  const [play, setPlay] = useState<PlayInfo | null>(null);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastReport = useRef(0);

  // load course outline
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"}/courses/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setCourse);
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
  }, [course]); // eslint-disable-line react-hooks/exhaustive-deps

  // resolve play info whenever the lesson changes
  useEffect(() => {
    if (currentLessonId == null) return;
    if (!tokenStore.get()) {
      window.location.href = "/login";
      return;
    }
    setError("");
    api<PlayInfo>(`/learning/lessons/${currentLessonId}/play-url`)
      .then((info) => {
        setPlay(info);
        // resume playback in the next tick after src updates
        setTimeout(() => {
          if (videoRef.current && info.resume_position_s > 0) {
            videoRef.current.currentTime = info.resume_position_s;
          }
        }, 300);
      })
      .catch((e) => {
        setPlay(null);
        setError(e.message);
      });
  }, [currentLessonId]);

  const reportProgress = useCallback(() => {
    const video = videoRef.current;
    if (!video || !play) return;
    const now = Date.now();
    if (now - lastReport.current < 5000) return; // throttle 5s
    lastReport.current = now;
    api("/learning/progress", {
      method: "POST",
      body: JSON.stringify({
        lesson_id: play.lesson_id,
        position_s: Math.floor(video.currentTime),
        duration_s: Math.floor(video.duration || 0),
      }),
    }).catch(() => undefined);
  }, [play]);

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
              本节课需要购买课程后观看。
            </p>
            <button className="btn btn-primary">购买课程</button>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={play?.play_url}
            controls
            playsInline
            onTimeUpdate={reportProgress}
            onEnded={reportProgress}
            style={{ width: "100%", aspectRatio: "16/9", background: "#000", borderRadius: 12 }}
          />
        )}

        {play && (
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
            disabled={currentIndex >= allLessons.length - 1}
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
