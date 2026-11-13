# 本地一键发布：验证 → 打 tag → 推送（触发 GitHub Actions Release 流水线）。
#
# 用法（在仓库根目录，PowerShell）：
#   .\scripts\release.ps1 -Version v1.2.0
#   .\scripts\release.ps1 -Version v1.2.0 -SkipTests   # 紧急绕行（默认不推荐）
#
# 前置：已 push 到 GitHub 私有仓库、已配置 Release 工作流所需的 SSH secrets。

param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$Version,

    [switch]$SkipTests,

    [string]$Remote = "origin"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 0. 校验 tag 是否已存在
if (git tag -l $Version) { throw "tag $Version 已存在，请使用新版本号（v主.次.补丁）" }

# 1. 测试（后端 pytest + 前端 next build）
if (-not $SkipTests) {
    Write-Host "==> [1/3] 后端测试 (pytest)"
    Push-Location server
    try {
        & ".venv\Scripts\python.exe" -m pytest -q
        if ($LASTEXITCODE -ne 0) { throw "pytest 未通过，发布终止" }
    } finally { Pop-Location }

    Write-Host "==> [2/3] 前端生产构建"
    Push-Location web
    try {
        $env:NEXT_TELEMETRY_DISABLED = "1"
        & npx next build
        if ($LASTEXITCODE -ne 0) { throw "next build 未通过，发布终止" }
    } finally { Pop-Location }
} else {
    Write-Host "==> 跳过测试（-SkipTests），请确保你清楚风险"
}

# 2. 打 tag 并推送
Write-Host "==> [3/3] 打 tag $Version 并推送"
git tag $Version
git push $Remote main
git push $Remote $Version

Write-Host ""
Write-Host "发布已触发：tag $Version 已推送，GitHub Actions Release 工作流将自动验证并部署。"
Write-Host "进度查看：仓库 → Actions → Release；失败原因见对应 job 日志。"
