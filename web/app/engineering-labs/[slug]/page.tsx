import Link from "next/link";
import { notFound } from "next/navigation";
import { engineeringLabs, findEngineeringLab } from "@/lib/engineering-labs";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return engineeringLabs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const lab = findEngineeringLab((await params).slug);
  return lab ? { title: lab.title, description: lab.description } : {};
}

export default async function EngineeringLabPage({ params }: Props) {
  const lab = findEngineeringLab((await params).slug);
  if (!lab) notFound();

  return <>
    <section className="ac-page-hero">
      <div className="container">
        <div className="ac-breadcrumb"><Link href="/curriculum#engineering-labs">课程地图</Link></div>
        <h1>{lab.title}</h1>
        <p className="ac-muted">{lab.description}</p>
      </div>
    </section>
    <section className="container ac-section cm-planned-body">
      <div>
        <h2>先修与环境</h2>
        <p>{lab.requirements}</p>
        <h2>工作原理</h2>
        <p>{lab.principle}</p>
        <h2>实验步骤</h2>
        <ol>
          {lab.tasks.map((task) => <li key={task.title}>
            <h3>{task.title}</h3>
            <p>{task.detail}</p>
            {task.command && <pre style={{ overflowX: "auto" }}><code>{task.command}</code></pre>}
          </li>)}
        </ol>
        <h2>验收要求</h2>
        <p>{lab.assessment}</p>
      </div>
      <aside>
        <h2>实验文件</h2>
        {lab.files.map((file) => <a key={file.name} href={`/code/engineering-labs/${file.name}`} download>{file.label}</a>)}
        {lab.references.length > 0 && <h3>参考文档</h3>}
        {lab.references.map((source) => <a key={source.url} href={source.url}>{source.title}</a>)}
      </aside>
    </section>
  </>;
}
