import lesson from "@/content/p1-trustworthy.json";
export {lesson};
export type LabChapter=(typeof lesson.chapters)[number];
export function labChapterHref(chapter:LabChapter){const uid=`p1-lab-${chapter.id}`;return chapter.free?`/preview/${lesson.courseSlug}/${uid}`:`/learn/${lesson.courseSlug}?unit=${uid}`;}
