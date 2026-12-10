import catalog from "@/content/course-standard.json";
import {presentCourseData} from "./course-names";
export const standardCourses=presentCourseData(catalog.courses);
export type StandardCourse=(typeof standardCourses)[number];
export function courseStandard(value:string){return standardCourses.find(c=>c.sku===value||c.slug===value);}
export function standardUnitHref(course:StandardCourse,uid:string){return `/learn/${course.slug}?unit=${uid}`;}
