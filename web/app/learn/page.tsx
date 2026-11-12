"use client";

import Link from "next/link";
import Image from "next/image";
import {findProgram} from "@/lib/academy";
import {courseImage,courseVisuals} from "@/lib/course-visuals";
import { useEffect, useState } from "react";
import { api, type MyCourse, tokenStore, localCoursePreviewEnabled } from "@/lib/client-api";

export default function LearnHome() {
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [error, setError] = useState("");
  const [localPreview,setLocalPreview]=useState(false);

  useEffect(() => {
    let active=true;
    localCoursePreviewEnabled().then(async enabled=>{
      if(!active)return;setLocalPreview(enabled);
      if(!enabled&&!tokenStore.get()){window.location.href="/login";return;}
      try{const result=await api<MyCourse[]>("/learning/my");if(active)setCourses(result);}
      catch(e){if(active)setError(e instanceof Error?e.message:"课程加载失败");}
    });
    return()=>{active=false;};
  }, []);

  return (
    <div className="container" style={{ padding: "48px 24px" }}>
      <h1 style={{ fontSize: 30, marginBottom: 28 }}>{localPreview?"本地课程调试 · 全部课程":"我的学习"}</h1>
      {error && <p className="form-error">{error}</p>}
      {courses === null && !error && <p className="empty-hint">加载中…</p>}
      {courses?.length === 0 && (
        <div className="empty-hint" style={{ paddingBottom: 40 }}>
          还没有课程，<Link href="/courses" className="see-all">去逛逛 →</Link>
        </div>
      )}
      <div className="course-grid">
        {courses?.map((course) => {
          const pct =
            course.total_lessons > 0
              ? Math.round((course.completed_lessons / course.total_lessons) * 100)
              : 0;
          return (
            <Link key={course.id} href={`/learn/${course.slug}`} className="course-card">
              <div className="course-cover cx-learn-cover"><Image src={courseImage(findProgram(course.slug)?.sku??"u2")} alt={courseVisuals[findProgram(course.slug)?.sku??"u2"].alt} fill sizes="(max-width: 700px) 90vw, 360px"/></div>
              <div className="course-body">
                <h3>{course.title}</h3>
                <p>{course.subtitle}</p>
                <div style={{ marginTop: 8 }}>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--text-dim)" }}>
                    {localPreview?`共 ${course.total_lessons} 节 · 全部可读`:`${course.completed_lessons}/${course.total_lessons} 节 · ${pct}%`}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
