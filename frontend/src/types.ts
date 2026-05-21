export interface NodeData {
  id: string;
  name: string;
  type: string;
  lat: number;
  lng: number;
}

export interface EdgeData {
  source: string;
  target: string;
  distance: number;
  weather_weight: number;
  base_cost: number;
  effective_cost: number;
}

export interface TopologyData {
  nodes: NodeData[];
  edges: EdgeData[];
}

export interface PathResult {
  source: string;
  target: string;
  path: string[];
  total_weight: number;
  edges: EdgeData[];
  hop_count: number;
}

export interface RoutingEntry {
  destination: string;
  destination_name: string;
  next_hop: string;
  next_hop_name: string;
  total_weight: number;
  hop_count: number;
  path: string[];
}
