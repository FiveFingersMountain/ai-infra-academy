# 欢迎来到 AI Infra Academy 实战沙箱 👋

这是一台**随课附赠的教学沙箱**（code-server：浏览器 VS Code + 终端）。

## 快速验证

```bash
python3 --version   # Python 3
node --version      # Node.js / npm
git --version
```

## 试用命令

```bash
# 模拟一次推理服务的健康检查
curl -s http://127.0.0.1:8080/healthz || echo "（本沙箱未预置服务，可自己起一个：python3 -m http.server 9000）"
```

## 提示

- 左侧资源管理器可以看到本文件；终端在顶部菜单 `终端 → 新建终端`。
- 课程代码与数据在正式云环境里由预烘焙镜像提供；本演示沙箱是最小样例。
- 关闭浏览器标签即「挂起」的体验入口在环境中心（/workspaces）。
