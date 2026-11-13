
## 独立交付实训：设备可见到业务可用之间的五道门

接到一台昇腾服务器，`npu-smi` 能显示设备，只能证明当前宿主机层可枚举，不能证明容器可访问、设备插件已注册、调度器能分配或模型能正确运行。先画五层链路：宿主机设备与驱动 → 运行时与库 → 容器设备映射 → Kubernetes 插件与可分配资源 → 获得设备的业务 Pod。每层分别保存命令、版本、输出和时间。

### 版本与证据的组合

建立可替换环境清单：硬件型号、固件/驱动、CANN、容器运行时、设备插件、推理引擎、模型 revision、镜像 digest。兼容关系按对应版本的官方资料和实机验证，不使用“最新即可”的策略。CUDA 的设备资源键、共享机制与内核参数不能原样当作昇腾设置。把资源键放到配置，而非写死在课程正文或业务代码。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线检查五层证据字段齐全；故障输入只有宿主机可见，应列出其余缺失项；迁移输入缺少业务探针，应仍然未完成。这里实际执行的是能力清单检查，没有连接集群，`actual_engine_verified=false`。字段齐全表示可以开始真实验证，不构成设备已验收。

### 排障树与参考答案

Pod Pending 时先看调度事件和请求资源，再看节点可分配量、污点、亲和性、配额；不要先重装驱动。Pod 已启动却导入运行库失败，核对容器内库、ABI、挂载与权限；设备可见但推理失败，继续检查模型格式、算子与引擎版本。每次只改一个可解释变量，保存修改前后证据。不要在共享节点上任意重启运行时。

独立任务：把原本一个“设备正常”的布尔字段拆成五道门，并给每道门写一个可失败的探针。设备提供后，用独立 namespace、明确资源限额、短生命周期测试模型验证；保留清理命令和回滚方式。验收交付物是一张版本矩阵、一份失败定位记录及一个实际业务响应，而不是设备列表截图。

参考：[Kubernetes 设备插件](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/device-plugins/)。具体昇腾插件安装与资源名称须随环境适配文件更新。
