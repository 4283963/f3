import type { TopologyData, PathResult, RoutingEntry } from '../types';

const API_BASE = '/api';

export async function loadLSA(lsaData: unknown): Promise<{ success: boolean; message: string; topology: TopologyData }> {
  const response = await fetch(`${API_BASE}/lsa/raw`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(lsaData),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to load LSA data');
  }
  return response.json();
}

export async function getTopology(): Promise<TopologyData> {
  const response = await fetch(`${API_BASE}/topology`);
  if (!response.ok) {
    throw new Error('Failed to fetch topology');
  }
  return response.json();
}

export async function getSampleLSA(): Promise<unknown> {
  const response = await fetch(`${API_BASE}/sample-lsa`);
  if (!response.ok) {
    throw new Error('Failed to fetch sample LSA');
  }
  return response.json();
}

export async function getShortestPath(source: string, target: string): Promise<PathResult & { reachable: boolean; message?: string; error?: string }> {
  const response = await fetch(`${API_BASE}/path`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ source, target }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to calculate path');
  }
  return response.json();
}

export async function getRoutingTable(source: string): Promise<{ source: string; routing_table: RoutingEntry[]; error?: string }> {
  const response = await fetch(`${API_BASE}/routing/${source}`);
  if (!response.ok) {
    throw new Error('Failed to fetch routing table');
  }
  return response.json();
}

export async function updateWeather(source: string, target: string, weatherWeight: number): Promise<unknown> {
  const response = await fetch(`${API_BASE}/weather`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ source, target, weather_weight: weatherWeight }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to update weather');
  }
  return response.json();
}

export async function clearTopology(): Promise<unknown> {
  const response = await fetch(`${API_BASE}/topology`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Failed to clear topology');
  }
  return response.json();
}

export async function deleteNode(nodeId: string): Promise<{ success: boolean; message: string; topology: TopologyData }> {
  const response = await fetch(`${API_BASE}/nodes/${nodeId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to delete node');
  }
  return response.json();
}

export async function deleteEdge(source: string, target: string): Promise<{ success: boolean; message: string; topology: TopologyData }> {
  const response = await fetch(`${API_BASE}/edges/${source}/${target}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to delete edge');
  }
  return response.json();
}

export async function checkConnectivity(): Promise<{ is_connected: boolean; connected_components: string[][]; component_count: number }> {
  const response = await fetch(`${API_BASE}/topology/connected`);
  if (!response.ok) {
    throw new Error('Failed to check connectivity');
  }
  return response.json();
}

export interface TimeStatus {
  current_hour: number;
  is_playing: boolean;
  play_speed: number;
  edge_count: number;
  current_weights: Array<{
    source: string;
    target: string;
    hour: number;
    weather_weight: number;
    description: string;
  }>;
}

export async function getTimeStatus(): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/status`);
  if (!response.ok) {
    throw new Error('Failed to get time status');
  }
  return response.json();
}

export async function setTimeHour(hour: number): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/control`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hour }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(errorData.detail || 'Failed to set time');
  }
  return response.json();
}

export async function setPlaySpeed(speed: number): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/control`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ speed }),
  });
  if (!response.ok) {
    throw new Error('Failed to set play speed');
  }
  return response.json();
}

export async function startPlayback(speed?: number): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/play`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: speed ? JSON.stringify({ speed }) : undefined,
  });
  if (!response.ok) {
    throw new Error('Failed to start playback');
  }
  return response.json();
}

export async function pausePlayback(): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/pause`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('Failed to pause playback');
  }
  return response.json();
}

export async function togglePlayback(speed?: number): Promise<TimeStatus & { is_playing: boolean }> {
  const response = await fetch(`${API_BASE}/time/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: speed ? JSON.stringify({ speed }) : undefined,
  });
  if (!response.ok) {
    throw new Error('Failed to toggle playback');
  }
  return response.json();
}

export async function resetTime(): Promise<TimeStatus> {
  const response = await fetch(`${API_BASE}/time/reset`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('Failed to reset time');
  }
  return response.json();
}

export async function generateSampleScenario(): Promise<{ success: boolean; message: string; topology: TopologyData }> {
  const response = await fetch(`${API_BASE}/time/scenario/sample`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('Failed to generate sample scenario');
  }
  return response.json();
}

export interface EdgeTimeSeries {
  source: string;
  target: string;
  hourly_weights: Array<{
    hour: number;
    weather_weight: number;
    description: string;
  }>;
}

export async function getEdgeTimeSeries(source: string, target: string): Promise<EdgeTimeSeries> {
  const response = await fetch(`${API_BASE}/time/edges/${source}/${target}`);
  if (!response.ok) {
    throw new Error('Failed to get edge time series');
  }
  return response.json();
}

