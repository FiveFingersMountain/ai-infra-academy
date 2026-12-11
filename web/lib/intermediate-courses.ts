import analytics from "@/content/wb-analytics.json";
import automation from "@/content/wb-automation.json";
import presentation from "@/content/wb-ppt.json";
import writing from "@/content/wb-writing.json";
import agents from "@/content/wb-agents.json";

export type IntermediateLesson = {
  id: string;
  number: number;
  day: number;
  title: string;
  objective: string;
  minutes: number;
  blocks: number[];
  sample: string;
  deliverable: string;
  check: string;
  challenge: string;
  fail: string;
  reference: string;
  steps: { title: string; detail: string }[];
  image: string;
  route: string;
  prompt: string;
  referenceLink?: { label: string; href: string };
};

export type IntermediateCourse = {
  key: string;
  slug: string;
  title: string;
  label: string;
  audience: string;
  prerequisite: string;
  project: string;
  goal: string;
  outcome: string;
  boundary: string;
  starter: string;
  minutes: number;
  archive: string;
  files: { name: string; description: string }[];
  days: { number: number; theme: string; deliverable: string; minutes: number }[];
  lessons: IntermediateLesson[];
  assessment: { dimension: string; criterion: string }[];
  samples: Record<string, string>;
};

export const intermediateCourses: IntermediateCourse[] = [analytics, automation, presentation, writing, agents];
