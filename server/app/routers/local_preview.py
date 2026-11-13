"""Local owner review only. Never authenticates an account or grants an entitlement."""
from io import BytesIO
from urllib.parse import quote
from zipfile import ZipFile,ZIP_DEFLATED
from fastapi import APIRouter,Request,HTTPException
from fastapi.responses import FileResponse,StreamingResponse
from app.services.local_preview import enabled,require_local_preview,catalog,CONTENT
from app.routers.coursepack import PRODUCTS,standard_directory,standard_workbook,chapter_download

router=APIRouter(prefix='/learning/local-preview',tags=['local-preview'])

@router.get('/status')
def status(request:Request):
    from fastapi.responses import JSONResponse
    return JSONResponse({'enabled':enabled(request)},headers={'Cache-Control':'no-store'})

@router.get('/{slug}/download')
def download(slug:str,request:Request):
    require_local_preview(request)
    pack=catalog();course=next((c for c in pack['courses'] if c['slug']==slug),None)
    if course is None:raise HTTPException(404,'course not found')
    if slug=='ai-infra-fieldguide':
        artifact=PRODUCTS/'ai-infra-fieldguide.zip'
        if not artifact.is_file():raise HTTPException(503,'PDF archive is unavailable')
        return FileResponse(artifact,media_type='application/zip',filename='ai-infra-fieldguide.zip',headers={'Cache-Control':'private, no-store'})
    stream=BytesIO()
    with ZipFile(stream,'w',ZIP_DEFLATED) as archive:
        archive.writestr('README.md',f"# {course['title']}\n\n本地调试阅读包。\n")
        for i,uid in enumerate(uid for mod in course['modules'] for uid in mod['units']):
            archive.writestr(f'lessons/{i+1:03}.md',(CONTENT/'lessons'/f'{uid}.md').read_text(encoding='utf-8'))
        standard=standard_directory(slug)
        for directory in [CONTENT/'materials/common']+([standard] if standard is not None else [])+([CONTENT/'materials/rag'] if course['sku']=='rag' else [])+([CONTENT/'materials/p1-trustworthy'] if course['sku']=='p1' else []):
            for file in sorted(directory.rglob('*')):
                if file.is_file() and '__pycache__' not in file.parts and file.suffix!='.pyc':archive.write(file,f'{directory.name}/{file.relative_to(directory).as_posix()}')
        if course['sku']=='p1' and (PRODUCTS/'p1-trustworthy-lesson.pdf').is_file():archive.write(PRODUCTS/'p1-trustworthy-lesson.pdf','p1-trustworthy/可信压测实训讲义.pdf')
        if standard is not None and (PRODUCTS/(slug+'-standard.pdf')).is_file():archive.write(PRODUCTS/(slug+'-standard.pdf'),'practice/主线讲义.pdf')
    stream.seek(0)
    return StreamingResponse(iter(lambda:stream.read(64*1024),b''),media_type='application/zip',headers={'Cache-Control':'private, no-store','Content-Disposition':f"attachment; filename*=UTF-8''{quote(slug+'-coursepack.zip')}"})


@router.get('/{slug}/workbook')
def workbook(slug:str,request:Request):
    require_local_preview(request)
    return standard_workbook(slug)


@router.get('/{slug}/chapter/{unit}')
def chapter(slug:str,unit:str,request:Request):
    require_local_preview(request)
    return chapter_download(slug,unit)
