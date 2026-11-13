"""Publish the reviewed 5.2 chapters as navigable lessons, without executing author JS."""
import html
import json
import math
import re
from pathlib import Path
from standardize_courses import decorate_lesson

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'server/content'


def headings(text, level):
    result = []
    fence = False
    offset = 0
    for line in text.splitlines(keepends=True):
        if line.lstrip().startswith('```'):
            fence = not fence
        if not fence and re.match(r'^' + '#' * level + r' ', line):
            result.append((offset, line.strip()[level + 1:]))
        offset += len(line)
    return result


def plain(value):
    return html.unescape(re.sub(r'<[^>]+>', '', value)).strip()


def quizzes(text):
    """Convert the finite, authored object literal to JSON; never evaluate JavaScript."""
    match = re.search(r'var QUIZ\s*=\s*(\{.*?\n\});', text, re.S)
    assert match, 'Missing question feedback'
    literal = re.sub(r'("(?:\\.|[^"\\])*"|\b[A-Za-z_$][\w$]*\s*:|\b\d+\s*:)',
                     lambda m: m[0] if m[0].startswith('"') else json.dumps(m[0][:-1].strip()) + ':', match[1])
    feedback = json.loads(literal)
    questions = []
    for block in re.findall(r'<div class="quiz">(.*?)</div>', text, re.S):
        prompt = re.search(r'<p>(.*?)</p>', block, re.S)
        opts = re.search(r'<ul class="opts[^\"]*" data-q="(\d+)" data-ans="([A-Z,]+)">(.*?)</ul>', block, re.S)
        assert prompt and opts, 'Unrecognized authored quiz'
        options = []
        for row in re.findall(r'<li>(.*?)</li>', opts[3], re.S):
            value = plain(row)
            if re.match(r'^[A-Z][.、．]', value):
                options.append({'id': value[0], 'text': value[2:].strip()})
        answers = opts[2].split(',')
        assert options and set(answers) <= {o['id'] for o in options}
        fb = feedback[opts[1]]
        questions.append({'prompt': plain(prompt[1]), 'options': options, 'answers': answers,
                          'correct': plain(fb['right']), 'wrong': {k: plain(v) for k, v in fb['wrong'].items()}})
    assert len(questions) == 5, f'Expected 5 questions, got {len(questions)}'
    return questions


def prepare(text):
    questions = quizzes(text)
    # Remove author CSS, markup and event handlers; re-create the quiz as React controls.
    text = re.sub(r'<style\b[^>]*>.*?</style>', '', text, flags=re.S)
    first = text.index('<div class="quiz">')
    end = text.index('</script>', first) + len('</script>')
    text = text[:first] + '```course-quiz\n' + json.dumps(questions, ensure_ascii=False) + '\n```\n' + text[end:]
    # A five-question self-check does not qualify someone for the next advanced course.
    text = re.sub(r'^> \*\*5 题全对\*\*.*$', '> **完成自测后**：继续提交实验、决策表或项目证据；能解释答案不等于已经具备下一门课的先修能力。', text, flags=re.M)
    text = re.sub(r'^- \*\*5 题全对\*\*.*$', '- **完成自测后**：核对本节行动清单与实际产出，再判断是否达到下一阶段的先修要求。', text, flags=re.M)
    text = text.replace('这道题你已经超过多数候选人', '请继续用实际实验核对假设')
    return text


def clean_title(value):
    value = re.sub(r'^3\.\d+\s*', '', value)
    value = re.sub(r'\s*[｜|]技术点.*$', '', value)
    return value.strip()


def organize(catalog, check=False):
    baseline_path = CONTENT / 'course-structure-baseline.json'
    if baseline_path.exists():
        baseline = json.loads(baseline_path.read_text(encoding='utf-8'))
    else:
        baseline = {p['sku']: p['modules'] for p in catalog['courses']}
        assert not check, 'Course structure baseline is missing'
        baseline_path.write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    count = 0
    for course in catalog['courses']:
        sku = course['sku']
        path = ROOT / 'courses' / f'{"rag-production" if sku == "rag" else sku}-5.2-full.md'
        assert path.is_file(), f'Missing refreshed chapter: {path}'
        text = prepare(path.read_text(encoding='utf-8-sig'))
        top = headings(text, 2)
        assert len(top) == 4, path.name
        workflow_start, workflow_end = top[2][0], top[3][0]
        workflow = text[workflow_start:workflow_end]
        steps = headings(workflow, 3)
        assert steps, path.name
        tech = sku in {'p1', 'p2', 'p3', 'p4', 'u2', 'u3', 'g2', 'rag'}
        intro_title = '目标与工作流地图' if tech else '使用场景与决策地图'
        entries = [('overview', intro_title, text[top[0][0]:workflow_start], True)]
        chunks = []
        for i, (start, title) in enumerate(steps):
            end = steps[i + 1][0] if i + 1 < len(steps) else len(workflow)
            part = workflow[start:end]
            if chunks and (len(part) < 600 or len(chunks[-1][1]) < 600):
                chunks[-1] = (chunks[-1][0] + ' / ' + clean_title(title), chunks[-1][1] + '\n\n' + part)
            else:
                chunks.append((clean_title(title), part))
        for i, (title, part) in enumerate(chunks):
            entries.append((f'step-{i + 1:02}', title, part, course['priceCents'] == 0))
        entries.append(('review', '总结、速查与五题自测', text[workflow_end:], course['priceCents'] == 0))
        new_ids = []
        for suffix, title, body, free in entries:
            uid = f'revised-{sku}-{suffix}'
            note = '> 学习位置：目标与地图 → 核心工作流 → 实验与专题 → 验收与复盘。文中小节编号用于对照原讲义。\n\n'
            if tech:
                note += '> 文中的人物、公司、业务负载和性能目标为教学案例设定；目标不是已实现的性能承诺。标注“实测”的旧记录也不代表你的环境，GPU / 集群部分须按实验条件重新验证。\n\n'
            body = '# ' + title + '\n\n' + note + body.strip() + '\n'
            # Resolve authoring-relative references outside code fences.
            slug_map = {p['sku']: p['slug'] for p in catalog['courses']}
            def resolve(m):
                label, url = m.groups()
                if re.match(r'^(https?://|/|#)', url): return m[0]
                name = Path(url.split('#')[0]).name
                for key, slug in slug_map.items():
                    if name in {slug + '.md', key + '-5.2-full.md', key + '-weekly-map.md'}:
                        return f'[{label}](/courses/{slug}#syllabus)'
                target = ROOT / 'web/public/code' / course['slug'] / url
                if target.is_file(): return f'[{label}](/code/{course["slug"]}/{url})'
                return label
            body = '```'.join(part if i % 2 else re.sub(r'(?<!!)\[([^\]]+)\]\(([^)\s]+)\)', resolve, part) for i, part in enumerate(body.split('```')))
            body = decorate_lesson(catalog,sku,uid,body)
            meta = {'id': uid, 'title': title, 'minutes': max(3, math.ceil(len(body) / 500)), 'free': free,
                    'objective': '先看全局目标和流程，再按步骤解释机制、运行实验并核对产出。' if suffix == 'overview' else
                                 '核对速查表，完成五题自测，并用实际产出验证本课目标。' if suffix == 'review' else
                                 f'围绕“{title}”理解机制、检查代码与失败边界，保留可复查的学习证据。'}
            if check:
                assert catalog['units'].get(uid) == meta, uid + ' metadata is stale'
                assert (CONTENT / 'lessons' / f'{uid}.md').read_text(encoding='utf-8') == body, uid + ' body is stale'
            else:
                catalog['units'][uid] = meta
                (CONTENT / 'lessons' / f'{uid}.md').write_text(body, encoding='utf-8')
            new_ids.append(uid)
            count += 1
        for uid in list(catalog['units']):
            if uid.startswith(f'revised-{sku}-') and uid not in new_ids:
                assert not check, uid + ' is obsolete'
                del catalog['units'][uid]
                (CONTENT / 'lessons' / f'{uid}.md').unlink(missing_ok=True)
        original_ids = list(dict.fromkeys(uid for m in baseline[sku] for uid in m['units']))
        references = [uid for uid in original_ids if uid.startswith('source-')]
        handbook = f'source-{sku}-handbook'
        if handbook in catalog['units'] and handbook not in references: references.append(handbook)
        final = [uid for uid in original_ids if uid in {'capstone', 'architecture-defense'}]
        practice = [uid for uid in original_ids if uid not in references + final]
        practice=['standard-'+sku+'-project']+practice
        if sku=='p1' and (ROOT/'courses/p1-trustworthy/manifest.json').is_file():
            extra=json.loads((ROOT/'courses/p1-trustworthy/manifest.json').read_text(encoding='utf-8'))
            practice=['p1-lab-'+c['id'] for c in extra['chapters']]+practice
        modules = [
            {'title': '01 · 目标与全局地图', 'kind': 'overview', 'outcome': '知道课程解决什么问题、路线怎样展开、最后提交什么', 'units': [new_ids[0]]},
            {'title': '02 · 核心工作流' if tech else '02 · 决策与行动步骤', 'kind': 'workflow', 'outcome': '沿同一场景逐步拆解，每步连接机制、例子与验证', 'units': new_ids[1:-1]},
            {'title': '03 · 实验与专题' if tech else '03 · 配套阅读与实践', 'kind': 'practice', 'outcome': '用分节实验和专题阅读补齐步骤中的能力缺口', 'units': practice},
            {'title': '04 · 验收与复盘', 'kind': 'review', 'outcome': '完成自测，提交实际产出，再回到全局检查目标', 'units': final + [new_ids[-1]]},
        ]
        if references: modules.append({'title': '补充参考 · 原讲义与学习安排', 'kind': 'reference', 'outcome': '保留完整原稿、原小节编号与周历，按需查阅', 'units': references})
        modules = [m for m in modules if m['units']]
        if check: assert course['modules'] == modules, sku + ' structure is stale'
        else: course['modules'] = modules
    print(f'Organized 13 refreshed chapters into {count} navigable lessons and four learning phases.')
