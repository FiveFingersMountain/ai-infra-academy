python --version && docker version --format "{{.Server.Version}}"   # 版本对齐
kubectl cluster-info                                                 # 集群可达
curl -s http://127.0.0.1:8000/healthz | head -1                    # 本机服务活着
