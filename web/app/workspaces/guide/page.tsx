import Link from "next/link";

export const metadata = {
  title: "实战环境使用指南",
  description: "第一次用云上实战环境？从启动到跑实验、保存数据、查看额度，一页看完。",
};

const steps = [
  {
    n: "01",
    title: "启动环境",
    body: "在课程页点「启动实战环境」，或到「我的实战环境」按课程点启动。有免费 CPU 沙箱的课随时可开；GPU 课需要先购买课程（额度随课附赠）。",
  },
  {
    n: "02",
    title: "浏览器里打开，不用装任何东西",
    body: "启动成功后点「打开环境」，会进入浏览器版 VS Code。左侧是课程文件，底部有终端，和你本地用的编辑器基本一样。",
  },
  {
    n: "03",
    title: "找到本节代码，按讲义跑",
    body: "课程代码和数据已经预置在 /home/coder/workspace 下。回到讲义，照着「实验步骤」在终端里输入命令；跑完对照讲义里的参考分析核对结果。",
  },
  {
    n: "04",
    title: "不用了就停掉，数据不会丢",
    body: "直接关掉标签页也行：闲置 15 分钟会自动挂起，停止计费。下次点「恢复」接着用。想回到课程初始状态，点「重置」；重置会覆盖你在环境里的改动。",
  },
];

const faqs = [
  ["为什么显示「排队中 · 第 N 位」？", "同时用 GPU 的人到了上限。系统会按顺序自动补位，管理员扩容后立即启动，不需要反复点。CPU 沙箱不排队。"],
  ["环境打不开了 / 一直转圈？", "先在「我的实战环境」看状态和错误提示，点「重置并重试」。还不行就联系课程管理员，后台可以直接强制恢复。"],
  ["额度用完了怎么办？", "GPU 环境会停在「已挂起」，已写的数据还在。联系管理员加购额度后点「恢复」即可继续；CPU 沙箱不限时、不烧额度。"],
  ["代码改坏了，能找回来吗？", "点「重置到本节初始状态」会恢复课程预置的文件。你自己新写的文件请先复制到 /home/coder/workspace 之外，或及时下载到本地。"],
  ["每天都会自动回收吗？", "是的，每日 07:00 会强制回收过夜环境，避免无人使用还在计费。第二天重新启动即可，数据卷按镜像说明保留。"],
  ["环境能用来部署生产吗？", "不能。这是教学沙箱，配置、网络和权限都按教学场景裁剪，不构成生产环境或性能承诺。"],
];

export default function WorkspaceGuidePage() {
  return (
    <>
      <section className="ac-page-hero">
        <div className="container">
          <p className="ac-eyebrow">QUICK START · 5 MINUTES</p>
          <h1>第一次进环境，照着这四步走。</h1>
          <p className="ac-muted">
            实战环境是浏览器里的 VS Code + 终端，课程代码和数据已经放好。不用安装、不用配环境变量，也不要求你会 Linux。
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
            <Link href="/workspaces" className="btn btn-primary">去我的实战环境 ↗</Link>
            <Link href="/courses" className="btn btn-ghost">看课程</Link>
          </div>
        </div>
      </section>

      <div className="container" style={{ maxWidth: 900, paddingBottom: 64 }}>
        <div style={{ display: "grid", gap: 16, marginTop: 8 }}>
          {steps.map((s) => (
            <section key={s.n} className="panel" style={{ display: "flex", gap: 18, alignItems: "flex-start" }}>
              <span
                style={{
                  flex: "0 0 auto",
                  fontSize: 22,
                  fontWeight: 800,
                  color: "var(--accent, #4f8cff)",
                  opacity: 0.75,
                  lineHeight: 1.2,
                }}
              >
                {s.n}
              </span>
              <div>
                <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{s.title}</h2>
                <p style={{ margin: 0, color: "var(--text-dim)", lineHeight: 1.8, fontSize: 14 }}>{s.body}</p>
              </div>
            </section>
          ))}
        </div>

        <section className="panel" style={{ marginTop: 24 }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>环境里的三个位置</h2>
          <table className="admin-table">
            <thead>
              <tr>
                <th>位置</th>
                <th>是什么</th>
                <th>注意</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>/home/coder/workspace</code></td>
                <td>课程代码、数据和实验脚本</td>
                <td>「重置」会恢复到这里的初始状态</td>
              </tr>
              <tr>
                <td>VS Code 底部终端</td>
                <td>跑命令、启动服务、执行实验</td>
                <td>和本机终端用法一致</td>
              </tr>
              <tr>
                <td>环境访问地址</td>
                <td>当前实例的专属链接</td>
                <td>只对你有效，不要转发给他人</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="panel" style={{ marginTop: 20 }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>计费与回收规则（说清楚，不藏）</h2>
          <ul style={{ margin: 0, paddingLeft: 20, color: "var(--text-dim)", lineHeight: 1.9, fontSize: 14 }}>
            <li><b>CPU 沙箱</b>：免费、不限时，随时可开。</li>
            <li><b>GPU 环境</b>：按分钟计费，每门课随课附赠一笔额度；额度用尽自动暂停，不会悄悄扣费。</li>
            <li><b>闲置</b>：15 分钟没有心跳自动挂起，停止计费。</li>
            <li><b>每日 07:00</b>：强制回收过夜环境。</li>
            <li><b>加购</b>：额度不够时联系管理员追加，按实际使用记账。</li>
          </ul>
        </section>

        <section className="panel" style={{ marginTop: 20 }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>常见问题</h2>
          <div style={{ display: "grid", gap: 14 }}>
            {faqs.map(([q, a]) => (
              <div key={q}>
                <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>{q}</h3>
                <p style={{ margin: 0, color: "var(--text-dim)", lineHeight: 1.8, fontSize: 14 }}>{a}</p>
              </div>
            ))}
          </div>
        </section>

        <p style={{ marginTop: 24, color: "var(--text-dim)", fontSize: 12.5, lineHeight: 1.8 }}>
          说明：实战环境为按量租用的教学沙箱，配置随课程需要调整，不构成生产环境、性能或可用性承诺。
          遇到指南没覆盖的问题，请在课程页联系管理员，后台可查看并恢复你的环境。
        </p>
      </div>
    </>
  );
}
