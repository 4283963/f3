from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import json
import logging
from typing import List

from .graph_manager import GraphManager
from .sse_manager import sse_manager
from .time_simulator import time_simulator
from .models import (
    LSAData,
    WeatherUpdateRequest,
    PathRequest,
    MultiPathRequest,
    TimeControlRequest,
    EdgeTimeSeriesData,
    BatchTimeSeriesUpdate
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="民航路由网络规划系统", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

graph_manager = GraphManager()


@app.on_event("startup")
async def startup_event():
    time_simulator.on_time_change(handle_time_change)


def handle_time_change(time_data: dict):
    try:
        weights = time_data.get('weights', [])
        for w in weights:
            graph_manager.update_weather(w['source'], w['target'], w['weather_weight'])

        topology = graph_manager.get_topology()
        import asyncio
        asyncio.create_task(sse_manager.broadcast_time_update({
            **time_data,
            'topology': topology
        }))
    except Exception as e:
        logger.error(f"Error handling time change: {e}")


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {str(exc)}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)}
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    logger.warning(f"HTTP exception: {exc.status_code} - {exc.detail}")
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )


@app.get("/")
async def root():
    return {
        "name": "民航路由网络规划系统 API",
        "version": "1.0.0",
        "endpoints": {
            "POST /api/lsa": "加载 LSA 拓扑数据",
            "GET /api/topology": "获取当前拓扑结构",
            "POST /api/path": "计算最短路径",
            "POST /api/multipath": "计算多节点最短路径",
            "GET /api/routing/{source}": "获取指定源节点路由表",
            "POST /api/weather": "更新天气权重",
            "GET /api/sse": "SSE 实时更新连接",
            "DELETE /api/topology": "清空当前拓扑"
        }
    }


@app.post("/api/lsa")
async def load_lsa(lsa_data: LSAData):
    try:
        success, message = graph_manager.load_from_lsa(lsa_data.model_dump())
        if not success:
            raise HTTPException(status_code=400, detail=message)

        time_simulator.reset()
        edges = graph_manager.get_topology().get('edges', [])
        time_simulator.init_time_series(edges)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {
            "success": True,
            "message": message,
            "topology": topology
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading LSA: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load LSA: {str(e)}")


@app.post("/api/lsa/raw")
async def load_lsa_raw(request: Request):
    try:
        body = await request.body()
        lsa_data = json.loads(body)
        success, message = graph_manager.load_from_lsa(lsa_data)
        if not success:
            raise HTTPException(status_code=400, detail=message)

        time_simulator.reset()
        edges = graph_manager.get_topology().get('edges', [])
        time_simulator.init_time_series(edges)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {
            "success": True,
            "message": message,
            "topology": topology
        }
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON: {str(e)}")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading raw LSA: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to load LSA: {str(e)}")


@app.get("/api/topology")
async def get_topology():
    return graph_manager.get_topology()


@app.delete("/api/topology")
async def clear_topology():
    try:
        graph_manager.clear()
        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)
        return {"success": True, "message": "Topology cleared", "topology": topology}
    except Exception as e:
        logger.error(f"Error clearing topology: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to clear topology: {str(e)}")


@app.delete("/api/nodes/{node_id}")
async def delete_node(node_id: str):
    try:
        success, message = graph_manager.remove_node(node_id)
        if not success:
            raise HTTPException(status_code=404, detail=message)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {
            "success": True,
            "message": message,
            "topology": topology
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting node {node_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete node: {str(e)}")


@app.delete("/api/edges/{source}/{target}")
async def delete_edge(source: str, target: str):
    try:
        success, message = graph_manager.remove_edge(source, target)
        if not success:
            raise HTTPException(status_code=404, detail=message)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {
            "success": True,
            "message": message,
            "topology": topology
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting edge {source}-{target}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete edge: {str(e)}")


@app.get("/api/topology/connected")
async def check_connectivity():
    try:
        is_connected = graph_manager.is_connected()
        components = graph_manager.get_connected_components()
        return {
            "is_connected": is_connected,
            "connected_components": [list(c) for c in components],
            "component_count": len(components)
        }
    except Exception as e:
        logger.error(f"Error checking connectivity: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to check connectivity: {str(e)}")


@app.post("/api/path")
async def get_shortest_path(request: PathRequest):
    try:
        result = graph_manager.get_shortest_path(request.source, request.target)
        if result is None:
            return {
                "source": request.source,
                "target": request.target,
                "path": None,
                "total_weight": None,
                "edges": [],
                "hop_count": None,
                "reachable": False,
                "message": "No path found between nodes"
            }

        await sse_manager.broadcast_path_update({
            "source": request.source,
            "target": request.target,
            **result
        })

        return {
            "source": request.source,
            "target": request.target,
            **result,
            "reachable": True
        }
    except Exception as e:
        logger.error(f"Error calculating path {request.source}->{request.target}: {str(e)}")
        return {
            "source": request.source,
            "target": request.target,
            "path": None,
            "total_weight": None,
            "edges": [],
            "hop_count": None,
            "reachable": False,
            "error": str(e)
        }


@app.post("/api/multipath")
async def get_multiple_paths(request: MultiPathRequest):
    try:
        results = graph_manager.get_all_shortest_paths(request.sources, request.targets)
        return {"paths": results}
    except Exception as e:
        logger.error(f"Error calculating multipath: {str(e)}")
        return {"paths": [], "error": str(e)}


@app.get("/api/routing/{source}")
async def get_routing_table(source: str):
    try:
        routing_table = graph_manager.get_routing_table(source)
        return {"source": source, "routing_table": routing_table}
    except Exception as e:
        logger.error(f"Error getting routing table for {source}: {str(e)}")
        return {"source": source, "routing_table": [], "error": str(e)}


@app.post("/api/weather")
async def update_weather(request: WeatherUpdateRequest):
    try:
        success, message = graph_manager.update_weather(
            request.source,
            request.target,
            request.weather_weight
        )
        if not success:
            raise HTTPException(status_code=404, detail=message)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_weather_update({
            "source": request.source,
            "target": request.target,
            "weather_weight": request.weather_weight,
            "topology": topology
        })

        return {
            "success": True,
            "message": message,
            "topology": topology
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating weather {request.source}-{request.target}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to update weather: {str(e)}")


@app.get("/api/sse")
async def sse_endpoint():
    return await sse_manager.connect()


@app.get("/api/sse/clients")
async def get_sse_clients():
    return {"connected_clients": sse_manager.get_client_count()}


@app.get("/api/sample-lsa")
async def get_sample_lsa():
    return {
        "version": "1.0",
        "area_id": "0.0.0.0",
        "nodes": [
            {"id": "PEK", "name": "北京首都", "type": "airport", "lat": 40.0799, "lng": 116.6031},
            {"id": "SHA", "name": "上海虹桥", "type": "airport", "lat": 31.1979, "lng": 121.3363},
            {"id": "CAN", "name": "广州白云", "type": "airport", "lat": 23.3924, "lng": 113.2988},
            {"id": "SZX", "name": "深圳宝安", "type": "airport", "lat": 22.6373, "lng": 113.8100},
            {"id": "CTU", "name": "成都双流", "type": "airport", "lat": 30.5785, "lng": 103.9471},
            {"id": "HKG", "name": "香港赤鱲角", "type": "airport", "lat": 22.3080, "lng": 113.9185}
        ],
        "links": [
            {"source": "PEK", "target": "SHA", "distance": 1084, "weather_weight": 1.0, "base_cost": 1084},
            {"source": "PEK", "target": "CAN", "distance": 1883, "weather_weight": 1.2, "base_cost": 1883},
            {"source": "PEK", "target": "CTU", "distance": 1513, "weather_weight": 1.0, "base_cost": 1513},
            {"source": "SHA", "target": "CAN", "distance": 1212, "weather_weight": 1.0, "base_cost": 1212},
            {"source": "SHA", "target": "SZX", "distance": 1260, "weather_weight": 1.1, "base_cost": 1260},
            {"source": "SHA", "target": "HKG", "distance": 1310, "weather_weight": 1.0, "base_cost": 1310},
            {"source": "CAN", "target": "SZX", "distance": 102, "weather_weight": 1.0, "base_cost": 102},
            {"source": "CAN", "target": "HKG", "distance": 127, "weather_weight": 1.0, "base_cost": 127},
            {"source": "CAN", "target": "CTU", "distance": 1040, "weather_weight": 1.3, "base_cost": 1040},
            {"source": "SZX", "target": "HKG", "distance": 65, "weather_weight": 1.0, "base_cost": 65},
            {"source": "CTU", "target": "SZX", "distance": 1190, "weather_weight": 1.0, "base_cost": 1190}
        ]
    }


@app.get("/api/time/status")
async def get_time_status():
    return time_simulator.get_time_series_summary()


@app.post("/api/time/control")
async def control_time(request: TimeControlRequest):
    try:
        response = {}

        if request.hour is not None:
            if not time_simulator.set_current_hour(request.hour):
                raise HTTPException(status_code=400, detail="Invalid hour")
            response['hour_set'] = request.hour

        if request.speed is not None:
            time_simulator.play_speed = request.speed
            response['speed_set'] = request.speed

        response.update(time_simulator.get_time_series_summary())
        return response
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error controlling time: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/play")
async def start_playback(request: TimeControlRequest = None):
    try:
        speed = request.speed if request and request.speed else 1.0
        time_simulator.start_playback(speed)
        return time_simulator.get_time_series_summary()
    except Exception as e:
        logger.error(f"Error starting playback: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/pause")
async def pause_playback():
    try:
        time_simulator.stop_playback()
        return time_simulator.get_time_series_summary()
    except Exception as e:
        logger.error(f"Error pausing playback: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/toggle")
async def toggle_playback(request: TimeControlRequest = None):
    try:
        speed = request.speed if request and request.speed else 1.0
        is_playing = time_simulator.toggle_playback(speed)
        return {
            "is_playing": is_playing,
            **time_simulator.get_time_series_summary()
        }
    except Exception as e:
        logger.error(f"Error toggling playback: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/reset")
async def reset_time():
    try:
        time_simulator.reset()
        edges = graph_manager.get_topology().get('edges', [])
        time_simulator.init_time_series(edges)
        return time_simulator.get_time_series_summary()
    except Exception as e:
        logger.error(f"Error resetting time: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/time/edges/{source}/{target}")
async def get_edge_time_series(source: str, target: str):
    try:
        ts = time_simulator.get_time_series_for_edge(source, target)
        if ts is None:
            raise HTTPException(status_code=404, detail="Edge not found")
        return {
            "source": ts.source,
            "target": ts.target,
            "hourly_weights": [
                {
                    "hour": slot.hour,
                    "weather_weight": slot.weather_weight,
                    "description": slot.description
                }
                for slot in ts.hourly_weights
            ]
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting edge time series: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.put("/api/time/edges/{source}/{target}")
async def update_edge_time_series(source: str, target: str, data: EdgeTimeSeriesData):
    try:
        hourly_data = [w.model_dump() for w in data.hourly_weights]
        if not time_simulator.set_edge_hourly_weights(source, target, hourly_data):
            raise HTTPException(status_code=404, detail="Edge not found")

        if time_simulator.get_current_hour() is not None:
            current_weight = time_simulator.get_edge_weight_at_hour(
                source, target, time_simulator.get_current_hour()
            )
            if current_weight is not None:
                graph_manager.update_weather(source, target, current_weight)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {"success": True, "topology": topology}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating edge time series: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/edges/batch")
async def batch_update_edge_time_series(data: BatchTimeSeriesUpdate):
    try:
        results = []
        for edge_data in data.edges:
            hourly_data = [w.model_dump() for w in edge_data.hourly_weights]
            success = time_simulator.set_edge_hourly_weights(
                edge_data.source, edge_data.target, hourly_data
            )
            results.append({
                "source": edge_data.source,
                "target": edge_data.target,
                "success": success
            })

        current_hour = time_simulator.get_current_hour()
        for edge_data in data.edges:
            current_weight = time_simulator.get_edge_weight_at_hour(
                edge_data.source, edge_data.target, current_hour
            )
            if current_weight is not None:
                graph_manager.update_weather(edge_data.source, edge_data.target, current_weight)

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_topology_update(topology)

        return {"success": True, "results": results, "topology": topology}
    except Exception as e:
        logger.error(f"Error in batch time series update: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/time/scenario/sample")
async def generate_sample_scenario():
    try:
        time_simulator.generate_sample_scenario()

        current_hour = time_simulator.get_current_hour()
        weights = time_simulator.get_all_weights_at_hour(current_hour)
        for w in weights:
            graph_manager.update_weather(w['source'], w['target'], w['weather_weight'])

        topology = graph_manager.get_topology()
        await sse_manager.broadcast_time_update({
            'hour': current_hour,
            'is_playing': time_simulator.is_playing,
            'play_speed': time_simulator.play_speed,
            'weights': weights,
            'topology': topology
        })

        return {
            "success": True,
            "message": "Sample weather scenario generated",
            "topology": topology
        }
    except Exception as e:
        logger.error(f"Error generating sample scenario: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
