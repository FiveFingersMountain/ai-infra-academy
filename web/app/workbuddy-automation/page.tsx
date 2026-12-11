import type { Metadata } from "next";
import data from "@/content/wb-automation.json";
import { IntermediateCoursePage } from "@/app/components/intermediate-course-page";

export const metadata: Metadata = {
  title: data.title,
  description: data.subtitle,
};

export default function Page() {
  return <IntermediateCoursePage data={data as any} />;
}
