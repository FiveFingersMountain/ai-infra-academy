
## 独立交付实训：命令相同，为什么换个目录就失败

终端命令由可执行程序、参数、环境和当前工作目录共同决定。`python app.py` 的含义不是“去项目里找app”，而是在当前上下文解析路径。本节用隔离临时目录实际启动子进程：根目录有data/input.txt，在根目录读取成功，在work目录使用同一相对路径失败，改用由项目根解析的绝对路径后恢复。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

先在纸上写出每个案例的工作目录、传入路径、预期退出码，再执行。观察 exit_code、stdout、missing_file、absolute_argument。故障案例应该留下FileNotFoundError证据，不能把异常吞掉后输出“成功”。实验不修改你现有文件，也不依赖联网。

### 读懂一个错误

区分命令不存在、Python找不到脚本、脚本找不到数据、权限不足和应用返回失败。先看退出码与stderr，再看路径与环境，最后才考虑重装依赖。给文件名加引号可处理空格，但不能修复错误目录；使用绝对路径也不能修复文件不存在。真实项目应以脚本位置、明确project-root参数或配置解析路径，避免硬编码作者电脑盘符。

独立作业：将课包放到含空格的新目录运行，记录解释器完整路径和当前目录；给命令增加显式输入参数，再从另一个目录执行。Windows PowerShell与Linux shell的引号、管道和环境变量语法应分别说明，不能混写。验收要求别人仅按README可运行成功案例并故意重现失败，且解释为何修复有效。迁移到昇腾主机时先检查系统与解释器，再检查设备依赖；不要将终端路径问题归因于NPU。

参考：[Python subprocess](https://docs.python.org/3/library/subprocess.html)，[pathlib](https://docs.python.org/3/library/pathlib.html)。
