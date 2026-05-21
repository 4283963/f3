#!/bin/bash

echo "=============================================="
echo "  民航路由网络规划系统"
echo "=============================================="
echo ""
echo "正在启动后端服务..."
echo ""

cd backend
chmod +x start.sh

cd ..
cd frontend
chmod +x start.sh

echo "请分别在两个终端窗口中分别运行："
echo ""
echo "终端 1 (后端):"
echo "  cd backend && ./start.sh"
echo ""
echo "终端 2 (前端):"
echo "  cd frontend && ./start.sh"
echo ""
