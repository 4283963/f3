#!/bin/bash

echo "=============================================="
echo "  民航路由网络规划系统 - 后端启动脚本"
echo "=============================================="
echo ""

cd "$(dirname "$0")"

if [ ! -d "venv" ]; then
    echo "正在创建 Python 虚拟环境..."
    python3 -m venv venv
    source venv/bin/activate
    echo "正在安装依赖..."
    pip install -r requirements.txt
else
    source venv/bin/activate
fi

echo ""
echo "启动 FastAPI 服务器 (端口 8000)..."
echo "API 文档: http://localhost:8000/docs"
echo ""

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
