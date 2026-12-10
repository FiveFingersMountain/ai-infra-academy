"use client";

import { useState } from "react";

export function EmailSignup() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !name) {
      setError("请填写姓名和邮箱");
      return;
    }
    
    setLoading(true);
    setError("");
    
    try {
      // 调用后端 API 保存邮箱
      const res = await fetch("/api/camp-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      
      if (!res.ok) throw new Error("提交失败");
      
      setSubmitted(true);
    } catch (err) {
      setError("提交失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="camp-signup-success">
        <h3>🎉 报名成功！</h3>
        <p>我们会在 24 小时内发送课程详情和优惠码到你的邮箱。</p>
        <p className="camp-signup-note">请检查垃圾邮件文件夹，以防错过重要信息。</p>
      </div>
    );
  }

  return (
    <div className="camp-signup">
      <h3>获取课程详情和早鸟优惠</h3>
      <p className="camp-signup-desc">
        留下邮箱，我们会发送完整的课程大纲、案例分析和限时优惠码。
      </p>
      <form onSubmit={handleSubmit} className="camp-signup-form">
        <div className="camp-signup-field">
          <label htmlFor="camp-name">姓名</label>
          <input
            id="camp-name"
            type="text"
            placeholder="你的名字"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
            required
          />
        </div>
        <div className="camp-signup-field">
          <label htmlFor="camp-email">邮箱</label>
          <input
            id="camp-email"
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            required
          />
        </div>
        <button 
          type="submit" 
          className="btn btn-primary camp-signup-btn"
          disabled={loading}
        >
          {loading ? "提交中..." : "立即获取优惠 →"}
        </button>
        {error && <p className="camp-signup-error">{error}</p>}
      </form>
      <p className="camp-signup-privacy">
        我们尊重你的隐私，不会发送垃圾邮件。
      </p>
    </div>
  );
}
