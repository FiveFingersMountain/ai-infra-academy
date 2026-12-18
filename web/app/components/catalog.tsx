"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { DirectoryEntry, DirectoryFormat, DirectoryTrack } from "@/lib/course-directory";

const firstPageSize = 9;
const taskShortcuts = ["会议纪要", "销售周报", "内容创作", "自动化", "RAG", "推理"];
const trackLabels: Record<DirectoryTrack, string> = {
    beginner: "入门级",
    applied: "应用级",
    professional: "专业级",
};

type Option = { id: string; label: string };
type Props = {
    entries: DirectoryEntry[];
    formats: Record<DirectoryFormat, string>;
    layers: Option[];
    difficulties: Option[];
};

function DirectoryCard({ entry, format, selected, onCompare }: {
    entry: DirectoryEntry;
    format: string;
    selected?: boolean;
    onCompare?: () => void;
}) {
    return (
        <article className="hb-directory-card" data-track={entry.track}>
            <div className="hb-card-meta"><span>{trackLabels[entry.track]} · {format}</span><span>{entry.status}</span></div>
            <h3><Link href={entry.href}>{entry.title}</Link></h3>
            <dl>
                <div><dt>学完能交</dt><dd>{entry.result}</dd></div>
                <div><dt>开始前需要</dt><dd>{entry.prerequisite}</dd></div>
            </dl>
            <div className="hb-card-actions">
                {entry.sample && <Link href={entry.sample.href} className="hb-text-link">{entry.sample.label} <span className="sr-only"> · {entry.title}</span></Link>}
                <Link href={entry.href} className={entry.sample ? "hb-subtle-link" : "hb-text-link"}>查看详情 <span className="sr-only"> · {entry.title}</span></Link>
                {onCompare && <label className="hb-compare-choice"><input type="checkbox" checked={selected} onChange={onCompare} /><span>对比<span className="sr-only"> · {entry.title}</span></span></label>}
            </div>
        </article>
    );
}

export function CatalogFallback({ entries, formats }: Pick<Props, "entries" | "formats">) {
    return (
        <div className="hb-directory-grid">
            {entries.slice(0, firstPageSize).map((entry) => <DirectoryCard key={entry.href} entry={entry} format={formats[entry.format]} />)}
        </div>
    );
}

export function Catalog({ entries, formats, layers, difficulties }: Props) {
    const params = useSearchParams();
    const query = (params.get("q") ?? "").slice(0, 80);
    const track = params.get("track") ?? "";
    const format = params.get("format") ?? "";
    const sampleOnly = params.get("sample") === "1";
    const layer = params.get("layer") ?? "";
    const difficulty = params.get("level") ?? "";
    const sort = params.get("sort") ?? "";
    const activeLayer = layers.find((option) => option.id === layer);
    const activeDifficulty = difficulties.find((option) => option.id === difficulty);
    const activeTrack = Object.hasOwn(trackLabels, track) ? track : activeLayer || activeDifficulty ? "professional" : "";
    const activeFormat = Object.hasOwn(formats, format) ? format : "";
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const [limit, setLimit] = useState(firstPageSize);
    const [comparison, setComparison] = useState<string[]>([]);
    const [notice, setNotice] = useState("");
    const results = entries.filter((entry) => {
        if ((activeTrack && entry.track !== activeTrack) || (activeFormat && entry.format !== activeFormat)) return false;
        if ((sampleOnly && !entry.sample) || (activeLayer && !entry.layers?.includes(layer))) return false;
        if (activeDifficulty && entry.difficulty !== difficulty) return false;
        const searchable = `${entry.title} ${entry.result} ${entry.prerequisite} ${entry.topics}`.toLowerCase();
        return terms.every((term) => searchable.includes(term));
    });
    if (sort === "price") results.sort((a, b) => (a.amount ?? Infinity) - (b.amount ?? Infinity));
    if (sort === "reading") results.sort((a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity));

    const selected = comparison.flatMap((href) => entries.find((entry) => entry.href === href) ?? []);
    const hasFilters = Boolean(query || activeTrack || activeFormat || sampleOnly || sort);

    function update(changes: Record<string, string>) {
        const next = new URLSearchParams(window.location.search);
        for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        const search = next.toString();
        window.history.replaceState(null, "", `${window.location.pathname}${search ? "?" + search : ""}${window.location.hash}`);
        setLimit(firstPageSize);
    }

    function compare(href: string) {
        if (comparison.includes(href)) {
            setComparison(comparison.filter((item) => item !== href));
            setNotice("");
        } else if (comparison.length === 3) {
            setNotice("最多对比 3 项，请先移除一项。");
        } else {
            setComparison([...comparison, href]);
            setNotice("");
        }
    }

    return (
        <>
            <div className="hb-catalog-controls">
                <label className="hb-search">
                    <span>搜索课程、任务或技术</span>
                    <input type="search" maxLength={80} placeholder="例如：会议纪要、销售周报、RAG、推理" value={query} onChange={(event) => update({ q: event.target.value })} />
                </label>
                {!activeTrack && !query && (
                    <div className="hb-task-shortcuts" aria-label="按任务快速查找">
                        <span>常用任务</span>
                        {taskShortcuts.map((task) => <button className="hb-reset" type="button" key={task} onClick={() => update({ q: task })}>{task}</button>)}
                    </div>
                )}
                <div className="hb-filters" role="group" aria-label="按课程级别筛选">
                    <button type="button" aria-pressed={!activeTrack} onClick={() => update({ track: "", layer: "", level: "", sort: "" })}>全部</button>
                    {Object.entries(trackLabels).map(([id, title]) => <button key={id} type="button" aria-pressed={activeTrack === id} onClick={() => update({ track: id, layer: "", level: "", sort: "" })}>{title}</button>)}
                </div>
                <div className="hb-catalog-secondary">
                    <label>学习形式
                        <select value={activeFormat} onChange={(event) => update({ format: event.target.value })}>
                            <option value="">全部形式</option>
                            {Object.entries(formats).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
                        </select>
                    </label>
                    {activeTrack === "professional" && <>
                        <label>工程方向
                            <select value={activeLayer?.id ?? ""} onChange={(event) => update({ layer: event.target.value, track: "professional" })}>
                                <option value="">全部方向</option>
                                {layers.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                            </select>
                        </label>
                        <label>先修难度
                            <select value={activeDifficulty?.id ?? ""} onChange={(event) => update({ level: event.target.value, track: "professional" })}>
                                <option value="">全部难度</option>
                                {difficulties.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                            </select>
                        </label>
                        <label>排序
                            <select value={sort} onChange={(event) => update({ sort: event.target.value })}>
                                <option value="">推荐顺序</option>
                                <option value="price">参考价从低到高</option>
                                <option value="reading">阅读估时从短到长</option>
                            </select>
                        </label>
                    </>}
                    <label className="hb-check-label"><input type="checkbox" checked={sampleOnly} onChange={(event) => update({ sample: event.target.checked ? "1" : "" })} />有公开样课</label>
                    {hasFilters && <button type="button" className="hb-reset" onClick={() => update({ q: "", track: "", format: "", sample: "", layer: "", level: "", sort: "" })}>清除筛选</button>}
                </div>
            </div>
            <div className="hb-results-line">
                <p role="status">{results.length} 项匹配</p>
                {selected.length > 0 && <a href="#course-comparison" className="hb-text-link">查看已选对比（{selected.length}/3）↓</a>}
            </div>
            <p className="hb-catalog-notice" role="status">{notice}</p>
            {results.length > 0 ? (
                <div className="hb-directory-grid">
                    {results.slice(0, limit).map((entry) => <DirectoryCard key={entry.href} entry={entry} format={formats[entry.format]} selected={comparison.includes(entry.href)} onCompare={() => compare(entry.href)} />)}
                </div>
            ) : (
                <div className="hb-empty"><h3>没有找到匹配的课程</h3><p>换个关键词，或清除筛选查看全部课程。</p></div>
            )}
            {limit < results.length && <button className="btn btn-ghost hb-more" type="button" onClick={() => setLimit(limit + firstPageSize)}>显示更多课程（还有 {results.length - limit} 项）</button>}
            {selected.length > 0 && (
                <section className="hb-comparison" id="course-comparison" aria-labelledby="hb-comparison-title">
                    <div className="hb-section-title"><h3 id="hb-comparison-title">对比课程成果与先修</h3><button type="button" className="hb-reset" onClick={() => { setComparison([]); setNotice(""); }}>清空对比</button></div>
                    <div className="hb-comparison-grid">
                        {selected.map((entry) => (
                            <article className="hb-directory-card" data-track={entry.track} key={entry.href}>
                                <h4><Link className="hb-text-link" href={entry.href}>{entry.title}</Link></h4>
                                <dl>
                                    <div><dt>学完能交</dt><dd>{entry.result}</dd></div>
                                    <div><dt>开始前需要</dt><dd>{entry.prerequisite}</dd></div>
                                    <div><dt>学习形式</dt><dd>{entry.method}</dd></div>
                                    <div><dt>价格与安排</dt><dd>{entry.price ? `${entry.price} · ${entry.status}` : entry.status}</dd></div>
                                </dl>
                                <div className="hb-card-actions">
                                    {entry.sample && <Link className="hb-text-link" href={entry.sample.href}>{entry.sample.label}</Link>}
                                    <button type="button" className="hb-reset" onClick={() => compare(entry.href)}>移除<span className="sr-only"> · {entry.title}</span></button>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}
        </>
    );
}
