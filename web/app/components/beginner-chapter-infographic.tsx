import Image from "next/image";

type BeginnerChapterInfographicProps = {
  course: "workbuddy" | "content-creator" | "data-decision" | "code-starter" | "personal-brand";
  slug: string;
  title: string;
};

export function BeginnerChapterInfographic({
  course,
  slug,
  title,
}: BeginnerChapterInfographicProps) {
  return (
    <figure
      aria-label={`${title}章节导学图`}
      style={{
        margin: "1.5rem 0 2rem",
        padding: "clamp(0.5rem, 1.5vw, 1rem)",
        border: "1px solid rgba(34, 72, 87, 0.14)",
        borderRadius: "1rem",
        background: "#f8f6f0",
        boxShadow: "0 12px 32px rgba(20, 45, 58, 0.07)",
      }}
    >
      <Image
        src={`/images/beginner-chapters/${course}/${slug}.webp`}
        alt={`${title}：教学目标、关键技术与机制、学习流程和本章收获`}
        width={1440}
        height={810}
        sizes="(max-width: 900px) 100vw, 1100px"
        style={{ width: "100%", height: "auto", display: "block", borderRadius: "0.65rem" }}
        priority={false}
      />
      <figcaption
        style={{
          padding: "0.65rem 0.25rem 0.1rem",
          color: "#586873",
          fontSize: "0.88rem",
          lineHeight: 1.6,
        }}
      >
        本章导学图：先看目标、方法与交付成果，再跟随下方步骤完成练习。
      </figcaption>
      <a
        href={`/downloads/beginner-kits/${course}.zip`}
        download
        style={{
          display: "inline-flex",
          margin: "0.6rem 0.25rem 0.15rem",
          padding: "0.65rem 1rem",
          borderRadius: "999px",
          background: "#0c6264",
          color: "#fff",
          fontWeight: 700,
          fontSize: "0.9rem",
        }}
      >
        下载本课程实战工具包 ↓
      </a>
    </figure>
  );
}
