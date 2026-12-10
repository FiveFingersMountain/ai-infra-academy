import Link from "next/link";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/workbuddy-camp-modules.json";
import testimonials from "@/content/workbuddy-camp-testimonials.json";
import { getAllTemplates } from "@/lib/camp-templates";

export const metadata: Metadata = {
  title: "WorkBuddy 3 天 AI 办公实战营",
  description:
    "3 天，从 AI 小白到 AI 办公高手。带走 10 个可直接复用的工作流模板，每个模板配验证清单和常见错误库。",
};

export default function WorkBuddyCampPage() {
  return (
    <div className="container" style={{ padding: "3rem 1rem", maxWidth: "900px", margin: "0 auto" }}>
      {/* Hero Section */}
      <section style={{ textAlign: "center", marginBottom: "4rem" }}>
        <p className="text-sm font-semibold text-blue-600 uppercase tracking-wider mb-2">
          WorkBuddy 实战营 · ¥2,980
        </p>
        <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
          3 天，从 AI 小白
          <br />
          到 AI 办公高手
        </h1>
        <p className="text-xl text-gray-600 mb-8 leading-relaxed">
          带走 <strong>10 个可直接复用的工作流模板</strong>
          <br />
          每个配验证清单和常见错误库，学完就能用
        </p>
        <div className="flex gap-4 justify-center flex-wrap mb-8">
          <Link href="#pricing" className="btn btn-primary text-lg px-8 py-3">
            查看班期与报名 →
          </Link>
          <Link href="/workbuddy" className="btn btn-ghost text-lg px-8 py-3">
            先试免费课
          </Link>
        </div>
        <div className="flex gap-8 justify-center text-sm text-gray-500">
          <div>
            <span className="block text-2xl font-bold text-gray-900">3 天</span>
            <span>直播带练</span>
          </div>
          <div>
            <span className="block text-2xl font-bold text-gray-900">10 个</span>
            <span>工作流模板</span>
          </div>
          <div>
            <span className="block text-2xl font-bold text-gray-900">6 个月</span>
            <span>持续更新</span>
          </div>
        </div>
      </section>

      {/* Pain Points */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">你是不是也遇到了？</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-200">
            <h3 className="text-xl font-semibold mb-3">😩 学了不会用</h3>
            <p className="text-gray-700">
              课上演示很酷，回去面对自己的工作，还是不知道从哪开始。
            </p>
          </div>
          <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-200">
            <h3 className="text-xl font-semibold mb-3">🐌 效率没提升</h3>
            <p className="text-gray-700">
              用 AI 反而更慢了，要反复调整结果，不如自己写来得快。
            </p>
          </div>
          <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-200">
            <h3 className="text-xl font-semibold mb-3">🧩 缺乏系统性</h3>
            <p className="text-gray-700">
              零散学了很多技巧，工作里还是手动操作，没有可复用的模板。
            </p>
          </div>
          <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-200">
            <h3 className="text-xl font-semibold mb-3">😰 质量不可控</h3>
            <p className="text-gray-700">
              AI 生成的东西不敢直接用，怕出错被领导骂，不知道怎么检查。
            </p>
          </div>
        </div>
      </section>

      {/* Our Difference */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">我们的做法不一样</h2>
        <div className="bg-blue-50 p-8 rounded-lg border border-blue-200">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-blue-300">
                <th className="text-left py-3 px-4">维度</th>
                <th className="text-left py-3 px-4">大多数课程</th>
                <th className="text-left py-3 px-4">WorkBuddy 实战营</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              <tr className="border-b border-blue-100">
                <td className="py-3 px-4 font-semibold">教学逻辑</td>
                <td className="py-3 px-4 text-gray-600">工具正向教（先讲功能再讲应用）</td>
                <td className="py-3 px-4 font-semibold">场景倒推（从工作场景切入）</td>
              </tr>
              <tr className="border-b border-blue-100">
                <td className="py-3 px-4 font-semibold">交付物</td>
                <td className="py-3 px-4 text-gray-600">视频 + PDF 讲义</td>
                <td className="py-3 px-4 font-semibold">
                  三件套（提示词 + 验证清单 + 错误库）
                </td>
              </tr>
              <tr className="border-b border-blue-100">
                <td className="py-3 px-4 font-semibold">质量保障</td>
                <td className="py-3 px-4 text-gray-600">强调 AI 多强大</td>
                <td className="py-3 px-4 font-semibold">教"如何检查 AI 输出"</td>
              </tr>
              <tr className="border-b border-blue-100">
                <td className="py-3 px-4 font-semibold">学习形式</td>
                <td className="py-3 px-4 text-gray-600">录播单向输出，完课率 &lt;15%</td>
                <td className="py-3 px-4 font-semibold">
                  直播带练 + 作业批改，完课率 &gt;70%
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold">持续价值</td>
                <td className="py-3 px-4 text-gray-600">一次性交付，课程结束就完了</td>
                <td className="py-3 px-4 font-semibold">6 个月模板更新 + 社群答疑</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Curriculum */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">3 天课程安排</h2>
        <div className="space-y-6">
          {campModules.modules.map((day, dayIndex) => {
            const lessonSlugs = [
              ["competitive-analysis", "weekly-report", "quality-verification"],
              ["meeting-notes", "proposal-outline", "data-analysis"],
              ["workflow-map", "batch-generation", "template-library"],
            ];

            return (
              <div key={day.day} className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center gap-3 mb-4">
                  <span className="bg-blue-600 text-white px-3 py-1 rounded text-sm font-semibold">
                    Day {dayIndex + 1}
                  </span>
                  <h3 className="text-2xl font-bold">{day.title}</h3>
                  <span className="text-gray-500 text-sm ml-auto">{day.duration}</span>
                </div>
                <p className="text-gray-600 mb-4">{day.objective}</p>
                <div className="space-y-4">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const content = (
                      <>
                        <h4 className="font-semibold mb-2">{mod.name}</h4>
                        <p className="text-sm text-gray-600 mb-2">{mod.desc}</p>
                        <p className="text-xs text-blue-600">
                          <strong>带走：</strong>
                          {mod.takeaway}
                        </p>
                      </>
                    );

                    if (slug) {
                      return (
                        <Link
                          key={mod.name}
                          href={`/workbuddy-camp/lessons/${slug}`}
                          className="block bg-gray-50 p-4 rounded hover:bg-blue-50 hover:shadow-sm transition-colors"
                        >
                          {content}
                        </Link>
                      );
                    }

                    return (
                      <div key={mod.name} className="bg-gray-50 p-4 rounded">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Deliverables */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">学完带走什么</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {campModules.deliverables.map((item, index) => {
            const templateMatch = getAllTemplates().find(
              (t) => t.name === item.name
            );
            const content = (
              <>
                <span className="text-blue-600 font-bold">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-gray-500">{item.category}</p>
                </div>
              </>
            );

            if (templateMatch) {
              return (
                <Link
                  key={index}
                  href={`/workbuddy-camp/templates/${templateMatch.id}`}
                  className="flex items-start gap-3 p-3 bg-gray-50 rounded hover:bg-blue-50 hover:shadow-sm transition-colors"
                >
                  {content}
                </Link>
              );
            }

            return (
              <div
                key={index}
                className="flex items-start gap-3 p-3 bg-gray-50 rounded"
              >
                {content}
              </div>
            );
          })}
        </div>
        <div className="text-center mt-6">
          <Link
            href="/workbuddy-camp/templates"
            className="text-blue-600 font-semibold hover:underline"
          >
            查看全部 15 个模板详情 →
          </Link>
        </div>
      </section>

      {/* Testimonials */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">学员反馈</h2>
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {testimonials.testimonials.map((t) => (
            <div key={t.id} className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">{t.avatar}</span>
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-sm text-gray-500">{t.role}</p>
                </div>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-gray-400 text-xs">学习前：</span>
                  <p className="text-gray-600">{t.before}</p>
                </div>
                <div>
                  <span className="text-gray-400 text-xs">学习后：</span>
                  <p className="text-gray-600">{t.after}</p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-blue-600 font-bold">{t.highlight}</p>
                <p className="text-xs text-gray-500 mt-1">使用：{t.template_used}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-blue-50 rounded-lg p-6 text-center">
          <div className="grid md:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl font-bold text-blue-600">{testimonials.stats.avg_time_saved}</p>
              <p className="text-sm text-gray-600 mt-1">平均节省时间</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">{testimonials.stats.avg_efficiency_gain}</p>
              <p className="text-sm text-gray-600 mt-1">效率提升</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">{testimonials.stats.satisfaction_rate}</p>
              <p className="text-sm text-gray-600 mt-1">学员推荐</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">{testimonials.stats.completion_rate}</p>
              <p className="text-sm text-gray-600 mt-1">完课率</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">选择适合你的版本</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow-sm border-2 border-gray-200 p-8">
            <h3 className="text-2xl font-bold mb-2">个人版</h3>
            <p className="text-gray-500 mb-4">适合职场新人、自由职业者</p>
            <div className="mb-6">
              <span className="text-4xl font-bold text-gray-900">¥2,980</span>
              <span className="text-gray-400 line-through ml-2">¥3,980</span>
            </div>
            <ul className="space-y-2 text-sm mb-6">
              <li>✓ 3 天直播带练（9 个模块）</li>
              <li>✓ 15 个可复用模板</li>
              <li>✓ 10 份验证清单</li>
              <li>✓ 常见错误库（30+ 条）</li>
              <li>✓ 作业批改与反馈</li>
              <li>✓ 6 个月模板更新</li>
              <li>✓ 校友答疑社群</li>
            </ul>
            <Link href="/login?next=checkout/camp-personal" className="btn btn-primary w-full">
              报名个人版 →
            </Link>
          </div>
          <div className="bg-blue-50 rounded-lg shadow-sm border-2 border-blue-400 p-8 relative">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
              推荐
            </span>
            <h3 className="text-2xl font-bold mb-2">团队版</h3>
            <p className="text-gray-500 mb-4">适合中层管理者、企业</p>
            <div className="mb-6">
              <span className="text-4xl font-bold text-gray-900">¥15,000</span>
              <span className="text-gray-500"> / 10 人</span>
            </div>
            <ul className="space-y-2 text-sm mb-6">
              <li>✓ 个人版全部内容</li>
              <li>✓ 团队复制指南（管理者手册）</li>
              <li>✓ 1 次定制场景需求沟通</li>
              <li>✓ 团队专属答疑（1 小时）</li>
              <li>✓ 团队进度看板</li>
              <li>✓ 6 个月模板更新</li>
            </ul>
            <Link href="/login?next=checkout/camp-team" className="btn btn-primary w-full">
              咨询团队版 →
            </Link>
          </div>
        </div>
      </section>

      {/* Email Signup */}
      <section className="mb-16">
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-8 text-center">
          <h2 className="text-2xl font-bold mb-3">还有疑问？</h2>
          <p className="text-gray-600 mb-6">
            留下邮箱，我们会发送课程详细大纲、学员案例和限时优惠码
          </p>
          <form className="flex gap-3 max-w-md mx-auto" action="/api/camp-signup" method="POST">
            <input
              type="email"
              name="email"
              placeholder="your@email.com"
              required
              className="flex-1 px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:outline-none"
            />
            <button type="submit" className="btn btn-primary">
              获取资料
            </button>
          </form>
          <p className="text-xs text-gray-500 mt-3">
            我们尊重你的隐私，不会发送垃圾邮件
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-16">
        <h2 className="text-3xl font-bold text-center mb-8">常见问题</h2>
        <div className="space-y-4">
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">我完全没用过 AI，能跟上吗？</h3>
            <p className="text-sm text-gray-600">
              课程从零基础开始。Day 1 会带你完成第一个完整的 AI
              工作流，不需要编程基础，会复制粘贴文字就能开始。
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">学完真的能提效吗？</h3>
            <p className="text-sm text-gray-600">
              课程训练可复用的工作流和验证方法。效果取决于你的基础和投入，不承诺固定提效比例。但
              15 个模板和 10 个验证清单，可以覆盖 80% 的常见办公场景。
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">和其他 AI 课程有什么区别？</h3>
            <p className="text-sm text-gray-600">
              大多数课程教工具功能或零散技巧。这门课从工作场景倒推，每个场景配三件套：提示词模板 +
              验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的工作资产。
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">是录播还是直播？</h3>
            <p className="text-sm text-gray-600">
              3 天直播带练，每天有 3 小时实时互动（含实操练习和作业批改）。如果错过直播，可以看回放。
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">课程结束后还能获得支持吗？</h3>
            <p className="text-sm text-gray-600">
              购买后 6 个月内免费获取新增场景模板和案例更新。同时加入校友社群，遇到问题可以随时交流。
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="font-semibold mb-2">如何退款？</h3>
            <p className="text-sm text-gray-600">
              开课前 48 小时可全额退款。开课后不支持退款，但可以把名额转让给其他人。具体规则以订单协议为准。
            </p>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="text-center bg-gradient-to-b from-blue-50 to-white p-12 rounded-lg">
        <h2 className="text-3xl font-bold mb-4">不确定？先试免费课</h2>
        <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
          WorkBuddy 免费课有完整的办公案例和练习，可以先体验我们的教学方式，再决定是否报名实战营。
        </p>
        <div className="flex gap-4 justify-center flex-wrap">
          <Link href="/workbuddy" className="btn btn-ghost text-lg px-8 py-3">
            免费学 WorkBuddy
          </Link>
          <Link href="/courses#beginner" className="btn btn-primary text-lg px-8 py-3">
            查看入门级课程 →
          </Link>
        </div>
      </section>
    </div>
  );
}
