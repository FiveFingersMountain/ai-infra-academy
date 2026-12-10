# 逐章独立交付续作 · 2026-11-14

本次接续的是“所有章节按已确认的昇腾样板做透、可独立交付”的任务。范围仍是193个独立阅读单元：8节冻结样板、185个非样板单元。`all-course-upgrade-20261113.md`记录的统一主线改造，不代表全部章节已经完成商用终验。

## 本轮补齐的交付链路

- 185个起始包重新从独立目录解压执行，555组baseline、fault、transfer规则案例通过；记录绑定作者稿、实验输入、运行代码与ZIP哈希。
- 新增185个私有完整章节包：`lesson.html`、完整正文、随包配图、折叠参考解析、自测答案、起始代码、环境手册、个人报告模板及完整性清单。HTML阅读不依赖网站、CDN或JavaScript。整课命令在`environment/`运行；P1汇编附原样板包，样板命令在`reference-p1/`运行。
- 同步器根据实际源码与包哈希生成学习页入口；改稿、换图或改实验后需要重建并同步，不一致的包不发布有效标记。受保护下载沿用课程购买权限和60秒票据，票据绑定课程和章节，下载时再次检查撤权。
- 实际浏览器检查覆盖185个章节、13门课的目录筛选和搜索、65道复盘题、8组移动布局，以及5类代表性离线章节。检查实际下载字节与包清单一致，离线阅读阻断HTTP仍能显示随包图和答案。
- 修复企业评审多条件自测被简化为单选、三节修订章节丢失整课入口与流程图、作者边界注释显示给学员的问题。原样板冻结文件保持不变。
- 本轮重点核对RAG、容器、研究风险、混合精度及P1主线配图。纠正通用阈值、虚构参数/脚本、计数器口径、教学成本公式与实际程序不一致等问题。旧图按版本保留，当前使用图由资产清单指定。

后端及章节边界测试106项、原样板/整课/公共实验测试90项通过；前端生产构建与TypeScript检查通过。私有主线PDF从当前学习页面重新导出，保留诊断与自测参考答案；原来三份277页PDF不改写。最终文件和源码绑定结果以`courses/commercial/delivery-validation.json`及`_internal/qa/`记录为准。

本轮13份新主线讲义共500页，65道自测的答案编号和讲义源码哈希已逐份核对；PDF没有内部作者注释。离线HTML包与这些主线PDF是两种交付，汇编、专题的完整正文以独立章节包和学习页为准。

## 本地查看

复用现有本地服务，不停止或替换用户进程：

- `http://localhost:3000/courses/p1-inference-specialty/practice#chapter-library`
- `http://localhost:3000/learn/p1-inference-specialty?unit=revised-p1-step-03`
- 原样板：`http://localhost:3000/courses/p1-inference-specialty/lab`

学习页分别提供“独立实训包”和“完整交付包”。前者提供方法代码与教学输入；后者携带完整正文、配图和解析，生产环境需要购买权限。本地所有者预览的dev、显式开关与回环地址限制继续有效。

## 仍未完成的终验

存在配图、课包可运行、页面可访问，不自动构成逐章专家审定。尚未逐张完成技术复核的图保持待审；`manifest.json`把内容编写、本机实训、文件完整性、页面下载、图审和外部评审分别记录，不能把所有状态一起改成通过。

本轮选择16张修订图，其中15张有绑定当前图片哈希的AI技术与视觉复核记录；RAG表示章节的余弦数值表已改正，但示意坐标轴与向量标签还需统一，明确保留待修订。当前其余未取得有效版本图审记录的单元也保持待审，不能从本轮局部检查外推全部图都准确。

2026-12-10 修复 RAG 表示章节配图，把方向图调整为 xy 平面示意，表中保留沿 z 轴的向量和余弦结果。图审记录绑定 v4 哈希，并重新验证学习页和完整离线包。当前 16 个非样板单元具有版本绑定的 AI 图审记录，169 个待审。

用户已说明“暂时没有，环境稍后提供”。真实昇腾NPU、HCCL、多机、实际业务质量与性能仍待目标环境验收；外部专家签审和真实学员试学也没有结果。CPU、教学输入或自动检查不得替代这些证据。因此当前不能宣布“全部课程商用终验完成”。

## 重建与验收

在仓库根目录使用项目Python环境运行；`python`需对应Python 3.11+：

```text
python scripts/sync_course_sources.py
python scripts/commercial_handbooks.py
python scripts/sync_course_sources.py
python scripts/package_commercial_chapters.py --verify --require-all
python scripts/sync_course_sources.py
python scripts/sync_coursepack.py
python scripts/package_chapter_delivery.py
python scripts/sync_course_sources.py
python scripts/sync_coursepack.py
node scripts/chapter_delivery_qa.cjs
python scripts/audit_chapter_delivery.py --update-ledger
```

浏览器脚本默认使用3000页面与8100本地预览API；`LESSON_QA_BASE`和`LESSON_QA_API`可以替换。需要先准备脚本列出的代表性离线解压目录。PDF导出使用`QA_WEB_ORIGIN`指定实际预览站，再运行`node scripts/export_standard_pdfs.cjs`；可用`COURSE_SKUS`仅重导受影响的课程，结果按SKU合并。

`server/storage/products/chapters/`和私有PDF被Git忽略，部署时必须一起部署或在受控构建阶段重建。仅推送公开代码和元数据不会自动带上这些付费文件。不得复制完整正文、完整章节包或付费PDF到`web/public/`。部署前使用`package_chapter_delivery.py --check`核对源与ZIP，使用`audit_chapter_delivery.py`核对当前证据绑定。

配图修订继续使用内置ImageGen。原始提示词与版本见`image-prompts.json`、`figure-revision-round3.json`和`revision-20261114.json`，最终图审必须绑定实际图片SHA-256。计数器与分块预填充修订核对了[vLLM指标文档](https://docs.vllm.ai/en/latest/design/metrics/)及[优化说明](https://docs.vllm.ai/en/latest/configuration/optimization/)；实际运行时仍按选定引擎版本及昇腾兼容组复核。
