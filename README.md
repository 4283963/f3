# ✈️ 民航路由网络规划系统

基于 **OSPF 链路状态通告（LSA）** 的民航路由网络规划模拟系统，采用 **Python (FastAPI) + React (TypeScript)** 架构。

## 功能特性

### 后端模块
- 接收标准 OSPF 链路状态通告（LSA）格式的 JSON 文本
- 解析并转化为图结构（使用 NetworkX）
- **动态最短航路计算**：考虑天气权重阻尼的 Dijkstra 算法
- REST API 供前端查询拓扑节点和计算路径
- **SSE（Server-Sent Events）** 实现拓扑变动时的实时推送

### 前端模块
- Canvas 绘制动态拓扑图，支持节点拖拽
- 航线高亮显示，颜色编码表示天气状况
- 左侧：LSA 报文输入/生成器
- 右侧：路由表实时计算展示面板
- 天气权重动态调整

## 项目结构

```
F3/
├── backend/                    # FastAPI 后端
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py            # FastAPI 主应用
│   │   ├── graph_manager.py   # 图结构管理 & NetworkX 路径计算
│   │   ├── sse_manager.py     # SSE 事件管理器
│   │   ├── time_simulator.py  # 时序天气模拟器
│   │   └── models.py          # Pydantic 数据模型
│   ├── requirements.txt
│   └── start.sh
├── frontend/                   # React + TypeScript 前端
│   ├── src/
│   │   ├── components/
│   │   │   ├── LSAInputPanel.tsx      # LSA 输入面板
│   │   │   ├── TopologyCanvas.tsx     # Canvas 拓扑图
│   │   │   ├── RoutingTablePanel.tsx  # 路由表面板
│   │   │   └── TimeAxis.tsx           # 时间轴控制组件
│   │   ├── hooks/
│   │   │   └── useSSE.ts              # SSE 连接 Hook
│   │   ├── services/
│   │   │   └── api.ts                 # API 服务
│   │   ├── types.ts                   # TypeScript 类型定义
│   │   ├── App.tsx
│   │   ├── App.css
│   │   └── main.tsx
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── start.sh
└── start.sh
```

## 快速开始

### 环境要求
- Python 3.8+
- Node.js 16+
- npm 或 yarn

### 启动方式

**方式 1：分别启动**

```bash
# 终端 1：启动后端
cd backend
chmod +x start.sh
./start.sh

# 终端 2：启动前端
cd frontend
chmod +x start.sh
./start.sh
```

**方式 2：手动安装启动**

```bash
# 后端
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 前端（新终端）
cd frontend
npm install
npm run dev
```

### 访问地址

- 前端应用：http://localhost:3000
- 后端 API 文档：http://localhost:8000/docs
- SSE 事件流：http://localhost:8000/api/sse

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | API 信息 |
| POST | `/api/lsa` | 加载 LSA 拓扑数据 |
| POST | `/api/lsa/raw` | 加载原始 JSON LSA 数据 |
| GET | `/api/topology` | 获取当前拓扑结构 |
| DELETE | `/api/topology` | 清空当前拓扑 |
| POST | `/api/path` | 计算两点最短路径 |
| POST | `/api/multipath` | 计算多节点最短路径 |
| GET | `/api/routing/{source}` | 获取指定源节点路由表 |
| POST | `/api/weather` | 更新链路天气权重 |
| GET | `/api/sse` | SSE 实时更新连接 |
| GET | `/api/sample-lsa` | 获取示例 LSA 数据 |

## LSA JSON 格式

```json
{
  "version": "1.0",
  "area_id": "0.0.0.0",
  "nodes": [
    {
      "id": "PEK",
      "name": "北京首都",
      "type": "airport",
      "lat": 40.0799,
      "lng": 116.6031
    }
  ],
  "links": [
    {
      "source": "PEK",
      "target": "SHA",
      "distance": 1084,
      "weather_weight": 1.0,
      "base_cost": 1084
    }
  ]
}
```

### 字段说明

**节点 (Node):**
- `id`: 节点唯一标识（如机场三字码）
- `name`: 节点名称
- `type`: 节点类型
- `lat`, `lng`: 经纬度坐标

**链路 (Link):**
- `source`: 源节点 ID
- `target`: 目标节点 ID
- `distance`: 距离（公里）
- `weather_weight`: 天气权重（0.1-10.0，值越大表示天气越差）
- `base_cost`: 基础成本（默认等于 distance）

## 使用说明

1. **加载拓扑**：点击"加载示例"按钮获取示例数据，或手动输入 LSA JSON 格式数据，点击"提交拓扑"
2. **查看拓扑**：中间 Canvas 区域会显示网络拓扑图，可拖拽节点调整位置
3. **计算路径**：双击节点选择起点（蓝色）和终点（红色），系统自动计算最短路径
4. **调整天气**：在右侧面板选择链路，调整天气权重滑块，点击"应用天气"查看路径变化
5. **查看路由表**：选择源节点，查看该节点到所有其他节点的路由表

## 核心算法

- **最短路径计算**：Dijkstra 算法（NetworkX 实现）
- **动态权重**：`effective_cost = base_cost * weather_weight`
- **路由表生成**：单源最短路径（SSSP）

## 技术栈

**后端:**
- FastAPI - 高性能 Web 框架
- NetworkX - 复杂网络算法库
- SSE-Starlette - SSE 支持
- Pydantic - 数据验证

**前端:**
- React 18 - UI 框架
- TypeScript - 类型安全
- Vite - 构建工具
- Canvas API - 图形绘制
