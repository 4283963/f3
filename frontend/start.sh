#!/bin/bash

echo "=============================================="
echo "  民航路由网络规划系统 - 前端启动脚本"
echo "=============================================="
echo ""

cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
    echo "正在安装前端依赖..."
    npm install
fi

echo ""
echo "启动前端开发服务器 (端口 3000)..."
echo "访问地址: http://localhost:3000"
echo ""

npm run dev
