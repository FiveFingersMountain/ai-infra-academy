# Local sandbox preview. Uses the real local catalog; never enables real billing.
param([switch]$RequireCourseLogin)
$ErrorActionPreference='Stop'
$academyRoot=Split-Path -Parent $PSScriptRoot
$pythonPath=Join-Path $academyRoot 'server\.venv\Scripts\python.exe'
$webPath=Join-Path $academyRoot 'web'
$logPath=Join-Path $academyRoot '_internal\qa\preview-logs'
if(-not(Test-Path -LiteralPath $pythonPath)){throw 'Install the server virtual environment first.'}
if(Get-NetTCPConnection -LocalPort 3100,8100 -State Listen -ErrorAction SilentlyContinue){
    throw 'Preview ports 3100 or 8100 are already in use. Existing processes have not been stopped.'
}
New-Item -ItemType Directory -Path $logPath -Force | Out-Null
$env:ENVIRONMENT='dev'
$env:LOCAL_COURSE_PREVIEW=if($RequireCourseLogin){'false'}else{'true'}
$env:DATABASE_URL='sqlite:///'+((Join-Path $academyRoot 'server\academy.db').Replace('\','/'))
$env:CORS_ORIGINS='["http://localhost:3100","http://127.0.0.1:3100","http://localhost:3000","http://127.0.0.1:3000"]'
$env:API_BASE_URL='http://localhost:8100'
$env:NEXT_PUBLIC_API_BASE_URL='http://localhost:8100'
$env:NEXT_BUILD_DIR='.next-preview'
Push-Location $webPath
try{& npm.cmd run build;if($LASTEXITCODE -ne 0){throw 'Web build failed.'}}finally{Pop-Location}
$api=Start-Process -FilePath $pythonPath -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8100' -WorkingDirectory (Join-Path $academyRoot 'server') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logPath 'api.log') -RedirectStandardError (Join-Path $logPath 'api-error.log')
$nextScript=Join-Path $webPath 'node_modules\next\dist\bin\next'
$web=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"'+$nextScript+'"'),'start','-p','3100' -WorkingDirectory $webPath -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logPath 'web.log') -RedirectStandardError (Join-Path $logPath 'web-error.log')
Write-Output "Preview: http://localhost:3100 / http://localhost:3100/fieldguide"
Write-Output "Owned preview processes: API=$($api.Id), Web=$($web.Id). Sandbox billing only."
