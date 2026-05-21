import networkx as nx
from typing import Dict, List, Tuple, Optional
import json
from dataclasses import dataclass


@dataclass
class Node:
    id: str
    name: str
    type: str
    lat: float
    lng: float


@dataclass
class Edge:
    source: str
    target: str
    distance: float
    weather_weight: float
    base_cost: float


class GraphManager:
    def __init__(self):
        self.graph = nx.Graph()
        self.nodes: Dict[str, Node] = {}
        self.edges: List[Edge] = []

    def clear(self):
        self.graph.clear()
        self.nodes.clear()
        self.edges.clear()

    def load_from_lsa(self, lsa_data: Dict) -> Tuple[bool, str]:
        try:
            self.clear()

            nodes_data = lsa_data.get("nodes", [])
            for node_data in nodes_data:
                node = Node(
                    id=node_data["id"],
                    name=node_data.get("name", node_data["id"]),
                    type=node_data.get("type", "airport"),
                    lat=node_data.get("lat", 0),
                    lng=node_data.get("lng", 0)
                )
                self.nodes[node.id] = node
                self.graph.add_node(
                    node.id,
                    name=node.name,
                    type=node.type,
                    lat=node.lat,
                    lng=node.lng
                )

            edges_data = lsa_data.get("links", [])
            for edge_data in edges_data:
                source = edge_data["source"]
                target = edge_data["target"]
                distance = edge_data.get("distance", 100)
                weather_weight = edge_data.get("weather_weight", 1.0)
                base_cost = edge_data.get("base_cost", distance)

                if source not in self.nodes or target not in self.nodes:
                    continue

                edge = Edge(
                    source=source,
                    target=target,
                    distance=distance,
                    weather_weight=weather_weight,
                    base_cost=base_cost
                )
                self.edges.append(edge)

                effective_cost = base_cost * weather_weight

                self.graph.add_edge(
                    source,
                    target,
                    distance=distance,
                    weather_weight=weather_weight,
                    base_cost=base_cost,
                    weight=effective_cost
                )

            return True, "LSA data loaded successfully"
        except Exception as e:
            return False, f"Failed to load LSA data: {str(e)}"

    def update_weather(self, source: str, target: str, weather_weight: float) -> Tuple[bool, str]:
        try:
            if self.graph.has_edge(source, target):
                edge_data = self.graph[source][target]
                edge_data["weather_weight"] = weather_weight
                edge_data["weight"] = edge_data["base_cost"] * weather_weight
                self._update_edge_list()
                return True, "Weather updated"
            return False, "Edge not found"
        except Exception as e:
            return False, str(e)

    def remove_node(self, node_id: str) -> Tuple[bool, str]:
        try:
            if node_id not in self.nodes:
                return False, f"Node {node_id} not found"

            self.graph.remove_node(node_id)
            if node_id in self.nodes:
                del self.nodes[node_id]
            self._update_edge_list()
            return True, f"Node {node_id} removed successfully"
        except Exception as e:
            return False, f"Failed to remove node: {str(e)}"

    def remove_edge(self, source: str, target: str) -> Tuple[bool, str]:
        try:
            if not self.graph.has_edge(source, target):
                return False, f"Edge {source}-{target} not found"

            self.graph.remove_edge(source, target)
            self._update_edge_list()
            return True, f"Edge {source}-{target} removed successfully"
        except Exception as e:
            return False, f"Failed to remove edge: {str(e)}"

    def _update_edge_list(self):
        self.edges = []
        for u, v, data in self.graph.edges(data=True):
            edge = Edge(
                source=u,
                target=v,
                distance=data.get("distance", 0),
                weather_weight=data.get("weather_weight", 1.0),
                base_cost=data.get("base_cost", 0)
            )
            self.edges.append(edge)

    def is_connected(self) -> bool:
        try:
            return nx.is_connected(self.graph)
        except Exception:
            return len(self.nodes) <= 1

    def get_connected_components(self) -> List[List[str]]:
        try:
            return list(nx.connected_components(self.graph))
        except Exception:
            return [[node_id] for node_id in self.nodes.keys()]

    def has_path(self, source: str, target: str) -> bool:
        try:
            if source not in self.graph.nodes or target not in self.graph.nodes:
                return False
            return nx.has_path(self.graph, source, target)
        except Exception:
            return False

    def get_shortest_path(self, source: str, target: str) -> Optional[Dict]:
        try:
            if source not in self.graph.nodes or target not in self.graph.nodes:
                return None

            if source == target:
                return {
                    "path": [source],
                    "total_weight": 0,
                    "edges": [],
                    "hop_count": 0
                }

            if not self.has_path(source, target):
                return None

            path = nx.dijkstra_path(self.graph, source, target, weight="weight")
            total_weight = nx.dijkstra_path_length(self.graph, source, target, weight="weight")

            edges = []
            for i in range(len(path) - 1):
                u, v = path[i], path[i + 1]
                if not self.graph.has_edge(u, v):
                    return None
                edge_data = self.graph[u][v]
                edges.append({
                    "source": u,
                    "target": v,
                    "distance": edge_data.get("distance", 0),
                    "weather_weight": edge_data.get("weather_weight", 1.0),
                    "base_cost": edge_data.get("base_cost", 0),
                    "effective_cost": edge_data.get("weight", 0)
                })

            return {
                "path": path,
                "total_weight": total_weight,
                "edges": edges,
                "hop_count": len(path) - 1
            }
        except nx.NetworkXNoPath:
            return None
        except nx.NetworkXError as e:
            return None
        except Exception as e:
            return None

    def get_all_shortest_paths(self, sources: List[str], targets: List[str]) -> List[Dict]:
        results = []
        for src in sources:
            for tgt in targets:
                if src == tgt:
                    continue
                path_result = self.get_shortest_path(src, tgt)
                if path_result:
                    results.append({
                        "source": src,
                        "target": tgt,
                        **path_result
                    })
        return results

    def get_topology(self) -> Dict:
        try:
            is_connected = self.is_connected()
            components = self.get_connected_components()
        except Exception:
            is_connected = len(self.nodes) <= 1
            components = [[nid] for nid in self.nodes.keys()]

        return {
            "nodes": [
                {
                    "id": node.id,
                    "name": node.name,
                    "type": node.type,
                    "lat": node.lat,
                    "lng": node.lng
                }
                for node in self.nodes.values()
            ],
            "edges": [
                {
                    "source": edge.source,
                    "target": edge.target,
                    "distance": edge.distance,
                    "weather_weight": edge.weather_weight,
                    "base_cost": edge.base_cost,
                    "effective_cost": edge.base_cost * edge.weather_weight
                }
                for edge in self.edges
            ],
            "metadata": {
                "is_connected": is_connected,
                "connected_components": [list(c) for c in components],
                "node_count": len(self.nodes),
                "edge_count": len(self.edges)
            }
        }

    def get_routing_table(self, source: str) -> List[Dict]:
        try:
            if source not in self.graph.nodes:
                return []

            routing_table = []
            nodes = list(self.graph.nodes)

            for target in nodes:
                try:
                    if target == source:
                        continue

                    path_result = self.get_shortest_path(source, target)
                    if path_result:
                        next_hop = path_result["path"][1] if len(path_result["path"]) > 1 else target
                        routing_table.append({
                            "destination": target,
                            "destination_name": self.nodes[target].name if target in self.nodes else target,
                            "next_hop": next_hop,
                            "next_hop_name": self.nodes[next_hop].name if next_hop in self.nodes else next_hop,
                            "total_weight": path_result["total_weight"],
                            "hop_count": path_result["hop_count"],
                            "path": path_result["path"],
                            "reachable": True
                        })
                    else:
                        routing_table.append({
                            "destination": target,
                            "destination_name": self.nodes[target].name if target in self.nodes else target,
                            "next_hop": None,
                            "next_hop_name": None,
                            "total_weight": None,
                            "hop_count": None,
                            "path": None,
                            "reachable": False
                        })
                except Exception:
                    routing_table.append({
                        "destination": target,
                        "destination_name": self.nodes[target].name if target in self.nodes else target,
                        "next_hop": None,
                        "next_hop_name": None,
                        "total_weight": None,
                        "hop_count": None,
                        "path": None,
                        "reachable": False,
                        "error": True
                    })

            routing_table.sort(key=lambda x: (x["total_weight"] is None, x["total_weight"] if x["total_weight"] is not None else float('inf')))
            return routing_table
        except Exception as e:
            return []
