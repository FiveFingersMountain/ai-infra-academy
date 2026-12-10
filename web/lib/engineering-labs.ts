export const engineeringLabs = [
  {
    slug: "model-foundations",
    title: "模型与数据基础",
    description: "训练一元与二元语言模型，比较不同上下文和数据切分对预测的影响。",
    requirements: "Python 3.11+。能阅读列表、字典和自然对数表达式。",
    principle: "词表由训练集构建。训练时累计上下文和下一个 token 的频次，评估时计算独立文本的平均负对数似然。对同一词表、分词方式和评估集，困惑度更低表示模型给真实 token 分配了更高概率。现代 Transformer 使用可学习的表示和 Attention 来利用更长的上下文。",
    files: [{ name: "model_basics.py", label: "下载语言模型实验" }],
    tasks: [
      { title: "建立基线", detail: "运行默认语料。记录一元模型与二元模型的验证 token 数、未知词数和困惑度。解释二元模型在哪个上下文中获得额外信息。", command: "python model_basics.py" },
      { title: "改变平滑强度", detail: "在相同数据上改变平滑系数，比较从未出现的上下文与低频词。正的平滑系数让未知事件仍有正概率。", command: "python model_basics.py --alpha 0.1\npython model_basics.py --alpha 2.0" },
      { title: "换一批数据", detail: "准备训练和验证文本，每行一句，词之间用空格分隔。往验证集加入领域外词汇，比较未知词比例。用相同词表和切分做对照。", command: "python model_basics.py --train train.txt --eval validation.txt" },
    ],
    assessment: "提交语料切分、两个模型的指标和一次单变量对照。推导平均负对数似然与困惑度的关系，说明改变词表后为什么要重新建立可比较的基线。",
    references: [],
  },
  {
    slug: "pytorch-training-basics",
    title: "PyTorch 单机训练基础",
    description: "在 CPU 上完成数据切分、梯度更新、独立验证和精确续训。",
    requirements: "Python 3.11+ 和 PyTorch 2.6+，按 PyTorch 安装说明选择 CPU 包。",
    principle: "训练在每批数据上计算损失和梯度，优化器根据梯度与自身状态更新参数。验证使用固定的留出集和推理模式。续训需要恢复模型、优化器、轮次与采样随机状态，并用相同的数据切分。",
    files: [{ name: "train_cpu.py", label: "下载 PyTorch 训练脚本" }],
    tasks: [
      { title: "训练二分类模型", detail: "记录初始化和每轮的验证损失及准确率。指出生成标签使用的非线性项和隐藏层的作用。", command: "python train_cpu.py --epochs 12 --checkpoint continuous.pt" },
      { title: "模拟训练中断", detail: "先训练 6 轮，再从保存的状态续训至 12 轮。观察续跑开始时的损失是否与第 6 轮一致。", command: "python train_cpu.py --epochs 6 --checkpoint split.pt\npython train_cpu.py --epochs 12 --checkpoint split.pt --resume" },
      { title: "验证恢复证据", detail: "比较两次运行第 12 轮的验证指标。复制状态后移除 RNG 恢复，再观察采样顺序和结果变化。记录 Python、PyTorch 版本和种子。" },
    ],
    assessment: "用同一环境证明连续训练与分段续训的模型参数一致。说明为何单独恢复权重无法恢复 AdamW 的动量及采样顺序。",
    references: [{ title: "PyTorch 保存与恢复训练状态", url: "https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html" }],
  },
  {
    slug: "cuda-triton-operators",
    title: "CUDA 与 Triton 算子编写",
    description: "编写两种向量加法实现，验证非整块输入并测量块大小对延迟的影响。",
    requirements: "具备 C++ 或 Python 基础。实测使用 NVIDIA GPU、CUDA Toolkit，以及与设备匹配的 Linux PyTorch 和 Triton 环境。",
    principle: "CUDA 用线程和线程块计算全局索引，Triton 用程序实例和向量化偏移量表示一组索引。输入长度不是块大小的整数倍时，显式边界检查或掩码保护末块的读写。",
    files: [{ name: "vector_add.cu", label: "下载 CUDA 实现" }, { name: "vector_add.py", label: "下载 Triton 实现" }],
    tasks: [
      { title: "验证 CUDA 实现", detail: "对照 CPU 输出逐元素核对，覆盖长度为 1 和末块未填满的情况。", command: "nvcc -O2 vector_add.cu -o vector_add\n./vector_add" },
      { title: "验证 Triton 实现", detail: "先以 PyTorch 输出校验，再让基准工具预热和计时。记录每个形状、块大小对应的中位数延迟。", command: "python vector_add.py" },
      { title: "整理性能证据", detail: "固定设备、版本、类型和形状，只改块大小。说明小形状何时受启动开销影响，大形状何时需要观察显存带宽。以两次读取和一次写入估算有效带宽，明确单位与计时边界。" },
    ],
    assessment: "提交编译环境、正确性记录、原始计时和一条针对异常结果的复查。GPU 性能须在目标设备上实测。",
    references: [{ title: "CUDA C++ 编程指南", url: "https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/intro-to-cuda-cpp.html" }, { title: "Triton 向量加法示例", url: "https://triton-lang.org/main/getting-started/tutorials/01-vector-add.html" }],
  },
  {
    slug: "agent-systems",
    title: "Agent 平台与状态恢复",
    description: "部署本地双角色工作流，实现证据检索、复核、持久化和人工回退。",
    requirements: "Python 3.11+。能发送 HTTP 请求并阅读 JSON。",
    principle: "检索角色生成候选回复，复核角色以独立证据和版本校验。任务状态与证据 ID 保存在 SQLite，状态条件更新支持重复请求和恢复。示例用确定性角色验证工作流，以便复现每次交接。",
    files: [{ name: "agent_workflow.py", label: "下载双角色工作流" }],
    tasks: [
      { title: "验证正常与失败路径", detail: "运行自动自检，观察重启、重复推进、缺失证据和候选被篡改四个场景。", command: "python agent_workflow.py self-test" },
      { title: "在本地部署", detail: "启动服务并创建一个 download 任务。把响应里的 id 填到后续步骤中。服务监听本机地址。", command: "python agent_workflow.py serve --database agent-runs.sqlite" },
      { title: "从已保存状态恢复", detail: "向 POST /runs 发送 {\"topic\": \"download\"}。向 POST /runs/<id>/advance 发送 {\"expected\": \"queued\"}，重启服务后发送 {\"expected\": \"proposed\"}。用 GET /runs/<id> 核对证据和结果。再换成不存在的主题复现人工回退。" },
    ],
    assessment: "交付服务启动命令和四条用例的请求、返回与任务状态。解释条件更新如何处理并发推进，设计接入模型后评测超时、错误证据和人工审批的用例。",
    references: [],
  },
];

export function findEngineeringLab(slug: string) {
  return engineeringLabs.find((lab) => lab.slug === slug);
}
