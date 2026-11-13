## 本章实战：把“打成镜像”与“可以交付”分开验收

一个服务在开发者电脑上运行正常，但交付的镜像启动后找不到文件。团队此前只检查构建命令的退出码。你要补的是从构建上下文、工作目录、依赖和启动入口，到容器内实际用户与健康状态的一条可检查链。

本章不要求先租 GPU。先用标准库审查构建定义，再在你已有的 Docker 环境实际构建 CPU 探针服务。尚未构建时不能把静态审查结果写成镜像验证通过。后续换到昇腾推理镜像，还需要驱动挂载、设备权限、CANN 和框架兼容检查，CPU 镜像不是那部分的替代品。

### 图上的三个边界

第一条边界是构建机：COPY 的源相对于构建上下文，不是相对于你想象的任意磁盘位置。第二条是镜像：构建阶段看到的文件不一定存在于最终阶段。第三条是运行容器：工作目录、环境变量、挂载与用户权限会改变程序看到的路径。

依赖层先于经常变化的业务代码，有机会减少重复安装；但使用缓存不能证明依赖安全或可复现。多阶段构建能减少最终镜像中的构建工具，不能自动保证动态链接库、证书或模型文件齐全。

| 具体检查 | 失败表现 | 应保留的证据 |
| --- | --- | --- |
| COPY 与构建上下文 | 构建时找不到文件，或复制了错误目录 | 构建目录、命令、.dockerignore |
| WORKDIR 与启动入口 | 镜像构建成功，启动才报文件不存在 | 容器日志、入口命令、实际工作目录 |
| 非 root 用户 | 本机能写，容器内 Permission denied | UID/GID、挂载权限、写入目标 |
| 配置与密钥 | 环境串用，或敏感内容进入镜像层 | 配置来源；不提交真实密钥 |
| tag 与 digest | 同名标签在另一次拉取后变了内容 | 构建日志、镜像身份与检索日期 |

### 静态实验：找问题，不伪造构建成功

```bash
python run_chapter.py --case baseline --out definition-baseline
python run_chapter.py --case fault --out definition-fault
python run_chapter.py --case transfer --out definition-transfer
```

基线已经包含工作目录、非 root 用户和启动命令，但基础镜像使用可变标签，仍应留下 `mutable-base-image`。故障组再去掉工作目录和启动命令，并以 root 运行；迁移组换工作目录与 ENTRYPOINT，检查器不应因为没有 CMD 就误判它没有入口。

输出中的 `image_built=false` 不是故障，而是对工具能力的准确描述。检查器只是有限的教学静态分析器，不解释整个 Dockerfile 语言，不能发现所有多阶段、挂载或 ABI 问题。不要把消除它的提示当成安全认证。

### 在已有 Docker 环境完成真实构建

包内提供 demo_service.py 与 Dockerfile。在解压目录执行：

```bash
docker build -t academy-chapter-probe:local .
docker image inspect academy-chapter-probe:local
docker run --rm -p 127.0.0.1:8080:8080 academy-chapter-probe:local
```

另开终端访问 /healthz 和 /readyz，记录构建、启动、实际 UID 和响应。基础镜像 digest 从你实际使用的镜像仓库查询并核对，不照抄教学占位值。若本机没有 Docker，可先完成静态实验并注明“构建未执行”，本章交付档位不能标为真实容器通过。

故意把启动文件名改错，观察构建与运行的失败阶段；然后恢复入口，再重走同一路径。不要用后台进程残留的 200 响应冒充新容器成功，核对映射端口、容器身份与版本字段。

```answer
构建成功证明构建流程按当前条件结束，不证明最终镜像含有运行依赖，也不证明进程可以用目标用户启动。静态基线保留可变基础镜像提示是正确结果。迁移组的 ENTRYPOINT 是合法入口形式，检查不应仅寻找 CMD。真实构建验收至少包含镜像身份、启动日志和容器内用户路径验证；缺其中一项就无法把定义审查升级成实际交付结论。
```

### 独立交付

提交一份修正后的定义、一份故障定义、对应检查结果和实际构建记录；没有 Docker 时明确留空构建证据。迁移到 NPU 镜像时，另做“主机—容器—运行时—业务请求”核对表，保留设备检查与模型启动证据。不能因为容器里可以 import Python 包就宣称 NPU 已可用。

原始依据：[Docker 构建实践](https://docs.docker.com/build/building/best-practices/)、[多阶段构建](https://docs.docker.com/build/building/multi-stage/)、[Dockerfile 参考](https://docs.docker.com/reference/dockerfile/)。
