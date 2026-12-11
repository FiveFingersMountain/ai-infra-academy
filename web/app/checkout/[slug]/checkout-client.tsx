"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import QRCode from "qrcode";
import type { CourseDetail } from "@/lib/api";
import { api, tokenStore } from "@/lib/client-api";
import { findProgram, programUnits } from "@/lib/academy";
import { wsApi, fmtMinutes, type WorkspacePlan } from "@/lib/workspace-api";

interface Order {
  order_no: string;
  amount_cents: number;
  pay_payload: { mode?: string; channel?: string; code_url?: string };
}

function Checkout() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [qrImage, setQrImage] = useState("");
  const [plan, setPlan] = useState<WorkspacePlan | null>(null);
  const [channel, setChannel] = useState("wechat");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const program = findProgram(slug);
  useEffect(() => {
    if (!tokenStore.get()) {
      router.replace(`/login?next=${encodeURIComponent(`/checkout/${slug}`)}`);
      return;
    }
    let active = true;
    api<CourseDetail>(`/courses/${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setCourse(data); })
      .catch((e) => { if (active) setError(e.message); });
    wsApi<WorkspacePlan>(`/workspaces/plans/${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setPlan(data); })
      .catch(() => { if (active) setPlan(null); });
    return () => { active = false; };
  }, [slug, router]);

  async function createOrder() {
    if (!course || !accepted || program?.consultationOnly) return;
    setBusy(true); setError("");
    try {
      const created = await api<Order>("/payments/orders", {
        method: "POST", body: JSON.stringify({ course_id: course.id, channel }),
      });
      if (created.pay_payload.mode === "qr") {
        const codeUrl = created.pay_payload.code_url;
        if (!codeUrl) throw new Error("未收到付款码，请重试");
        setQrImage(await QRCode.toDataURL(codeUrl, { width: 232, margin: 3 }));
      }
      setOrder(created);
    } catch (e) { setError(e instanceof Error ? e.message : "订单创建失败，请重试"); }
    finally { setBusy(false); }
  }

  async function confirmPayment() {
    if (!order) return;
    setBusy(true); setError("");
    try {
      if (order.pay_payload.mode === "mock") {
        await api("/payments/mock/pay", { method: "POST", body: JSON.stringify({ order_no: order.order_no }) });
      }
      const status = await api<{ status: string }>(`/payments/orders/${order.order_no}`);
      if (status.status !== "paid") throw new Error("订单尚未支付，请稍后重试");
      // 有实战环境的课 -> 环境中心自动开环境；纯资料/无环境课 -> 直接去学习
      router.replace(plan ? `/workspaces?launch=${encodeURIComponent(slug)}` : `/learn/${slug}`);
    } catch (e) { setError(e instanceof Error ? e.message : "支付确认失败"); }
    finally { setBusy(false); }
  }

  return (
    <section className="container" style={{ maxWidth: 640, padding: "56px 24px" }}>
      <Link href={`/courses/${slug}`} className="see-all">← 返回课程</Link>
      <div className="panel" style={{ marginTop: 24 }}>
        <h1>确认课程订单</h1>
        {!course && !error && <p role="status">加载课程中…</p>}
        {course && <>
          <h2 style={{ marginTop: 24 }}>{course.title}</h2>
          <p style={{ color: "var(--text-dim)", margin: "12px 0" }}>{course.subtitle}</p>
          <p className="buy-price">¥{((order?.amount_cents ?? course.price_cents) / 100).toFixed(2)}</p>
          {!order ? <>
            <div className="ac-project-brief" style={{marginTop:20}}>
              <h3>本次课程内容</h3>
              <p>{program?.sku === "fieldguide" ? "三份原始 PDF，共 277 页：217 页工作手册、58 页参数图谱、2 页全流程速查图。约 446 MB，购买后在账户内下载，可离线保存。个人自学使用，不含持续更新承诺。" : program ? `${programUnits(program).length} 节图文目录，含实验步骤、自检与参考分析。` : "课程交付内容以对应课程目录为准。"}</p>
              {plan && <p className="ac-project-brief" style={{ marginTop: 10 }}>{plan.vendor === "cpu" ? "随课附赠免费 CPU 教学沙箱（浏览器打开 VS Code + 终端，课程代码与数据已预置，不限时）。" : `随课附赠 ${fmtMinutes(plan.gpu_minutes)}教学 GPU 额度（${plan.flavor_name}，教学沙箱，按分钟计费、额度用尽自动暂停，可联系管理员加购）。`}</p>}
              <p>直播、批改与答疑仅在具体班期另行约定时提供。访问期、服务方及退款条件请在付款前确认。</p>
              <Link href="/purchase-guide" className="ac-text-link">阅读购买与服务说明 →</Link>
            </div>
            {program?.consultationOnly ? <p style={{marginTop:18}}>本课程需先修评估或定制范围确认。<Link href="/about#contact" className="ac-text-link">查看联系与先修安排 →</Link></p> : <>
            <label className="field" style={{ marginTop: 24 }}>
              <span>支付方式</span>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} disabled={busy}>
                <option value="wechat">微信支付</option><option value="alipay">支付宝</option>
              </select>
            </label>
            <label style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:12,color:"var(--text-dim)",margin:"18px 0"}}><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} />我已核对课程、价格和实际交付范围，并阅读购买与服务说明。</label>
            <button className="btn btn-primary" onClick={createOrder} disabled={busy || !accepted}>{busy ? "创建中…" : "创建课程订单"}</button>
            </>}
          </> : <>
            <p style={{ margin: "16px 0", overflowWrap: "anywhere" }}>订单号：{order.order_no}</p>
            {order.pay_payload.mode === "mock" ? <>
              <p style={{ color: "var(--text-dim)", marginBottom: 16 }}>当前为开发沙箱，不会实际扣款。确认后将开通该课程的学习权限。</p>
              <button className="btn btn-primary" onClick={confirmPayment} disabled={busy}>{busy ? "确认中…" : "模拟支付并开始学习"}</button>
            </> : <>
              <p>使用{order.pay_payload.channel === "wechat" ? "微信" : "支付宝"}扫描二维码付款，付款后返回本页查询结果。</p>
              {qrImage && <img src={qrImage} alt="本订单付款二维码" width={232} height={232} style={{ display: "block", margin: "16px 0", maxWidth: "100%", height: "auto" }} />}
              <button className="btn btn-primary" onClick={confirmPayment} disabled={busy}>{busy ? "查询中…" : "查询支付结果"}</button>
            </>}
          </>}
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}

export default function CheckoutClient() {
  return <Suspense fallback={<p className="empty-hint">加载中…</p>}><Checkout /></Suspense>;
}
