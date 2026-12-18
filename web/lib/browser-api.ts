const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function browserApiUrl(path: string) {
    const local = typeof window !== "undefined" && loopback.has(window.location.hostname);
    if (configuredBase) {
        const target = new URL(configuredBase);
        if (local || (target.protocol === "https:" && !loopback.has(target.hostname))) {
            return configuredBase + path;
        }
    } else if (local) {
        return "http://localhost:8000" + path;
    }
    throw new Error("在线业务服务暂未配置，请通过客服咨询。");
}

export function browserRoute(path: string) {
    return basePath + path;
}

export function currentAppRoute() {
    const { pathname, search } = window.location;
    const localPath = basePath && (pathname === basePath || pathname.startsWith(basePath + "/"))
        ? pathname.slice(basePath.length) : pathname;
    return (localPath || "/") + search;
}
