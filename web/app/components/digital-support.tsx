"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { browserApiUrl } from "@/lib/browser-api";
import { answerSupport, standardSupportAnswer, supportHref, supportPrompts, type SupportAnswer } from "@/lib/support";

type ModelReply = { status: "matched" | "handoff" | "unavailable"; answers: SupportAnswer[] };
const handoff: SupportAnswer = {
    answer: "这个问题需要人工确认。请提交工单，运营会根据实际情况回复。",
    links: [],
    topic: "other",
};

export function DigitalSupport() {
    const dialog = useRef<HTMLDialogElement>(null);
    const launcher = useRef<HTMLButtonElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [question, setQuestion] = useState("");
    const [replies, setReplies] = useState<SupportAnswer[]>([]);
    const [pending, setPending] = useState(false);
    const currentRequest = useRef<AbortController | null>(null);
    const links = Array.from(new Map(replies.flatMap((reply) => reply.links).map((link) => [link.href, link])).values());

    function open() {
        dialog.current?.showModal();
        setIsOpen(true);
    }

    function close() {
        dialog.current?.close();
    }

    async function ask(value: string) {
        const next = value.trim();
        if (!next) return;
        currentRequest.current?.abort();
        setQuestion(next);
        setQuery("");
        const standard = standardSupportAnswer(next);
        if (standard) {
            setReplies([standard]);
            setPending(false);
            return;
        }
        const controller = new AbortController();
        currentRequest.current = controller;
        setReplies([]);
        setPending(true);
        const fallback = () => setReplies([answerSupport(next)]);
        const modelTimeout = Number(process.env.NEXT_PUBLIC_SUPPORT_ANSWER_TIMEOUT ?? 19_000);
        const timeout = window.setTimeout(() => {
            if (controller.signal.aborted) return;
            controller.abort();
            fallback();
            setPending(false);
        }, modelTimeout);
        try {
            const response = await fetch(browserApiUrl("/support/answer"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: next }),
                signal: controller.signal,
            });
            if (!response.ok) throw new Error("support unavailable");
            const result: ModelReply = await response.json();
            if (controller.signal.aborted) return;
            if (result.status === "matched" && result.answers.length) setReplies(result.answers);
            else if (result.status === "handoff") setReplies([handoff]);
            else fallback();
        } catch {
            if (!controller.signal.aborted) fallback();
        } finally {
            window.clearTimeout(timeout);
            if (!controller.signal.aborted) setPending(false);
        }
    }

    return (
        <div className="digital-support">
            <button type="button" ref={launcher} className="ds-launcher" aria-haspopup="dialog" aria-expanded={isOpen} aria-controls="digital-support-dialog" onClick={open}>
                <img src="/images/jin-beibei.svg" alt="" className="ds-avatar-sm" aria-hidden="true" />
                金贝贝
            </button>
            <dialog ref={dialog} id="digital-support-dialog" className="ds-dialog" aria-labelledby="digital-support-title" onClose={() => { setIsOpen(false); launcher.current?.focus(); }}>
                <header className="ds-dialog-header">
                    <div className="ds-persona">
                        <img src="/images/jin-beibei.svg" alt="金贝贝头像" className="ds-avatar" />
                        <div>
                            <h2 id="digital-support-title">金贝贝</h2>
                            <p>你好呀，我是金贝贝～选课、班期、企业培训都可以问我</p>
                        </div>
                    </div>
                    <button type="button" aria-label="关闭金贝贝" className="ds-close" onClick={close}>×</button>
                </header>
                <div className="ds-dialog-body">
                    <div className="ds-prompts" role="group" aria-label="常见问题">
                        {supportPrompts.map((prompt) => <button key={prompt} type="button" aria-pressed={question === prompt} onClick={() => ask(prompt)}>{prompt}</button>)}
                    </div>
                    <div className="ds-answer" aria-live="polite" aria-atomic="true">
                        {question ? <><strong className="ds-question">{question}</strong>
                            {pending ? <p className="ds-thinking"><span className="ds-thinking-face">善良的客户请稍等</span><span className="ds-dots" aria-hidden="true"><i /><i /><i /></span></p>
                                : replies.map((reply, index) => <p className="ds-reply" key={index}>{reply.answer}</p>)}
                        </> : <p className="ds-idle">可以点一个常见问题，也可以直接问我～</p>}
                    </div>
                    <div className="ds-links">
                        {links.map((link) => <Link key={link.href} href={link.href} onClick={close}>{link.label} →</Link>)}
                        <Link href={supportHref(replies[0]?.topic ?? "other")} onClick={close}>提交人工工单 →</Link>
                    </div>
                </div>
                <form className="ds-query" onSubmit={(event) => { event.preventDefault(); ask(query); }}>
                    <label htmlFor="digital-support-query" className="sr-only">输入客服问题</label>
                    <input id="digital-support-query" value={query} maxLength={160} onChange={(event) => setQuery(event.target.value)} placeholder="例如：我想学做销售周报" />
                    <button type="submit" className="btn btn-primary" disabled={!query.trim()}>提问</button>
                </form>
                <p className="ds-footnote">金贝贝根据站内公开资料回答。联系方式、订单号请填在人工工单里。</p>
            </dialog>
        </div>
    );
}
