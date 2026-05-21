import { useEffect, useCallback } from 'react';
import type { TopologyData, PathResult } from '../types';
import type { TimeStatus } from '../services/api';

interface SSEHandlers {
  onTopologyUpdate?: (topology: TopologyData) => void;
  onPathUpdate?: (path: PathResult) => void;
  onWeatherUpdate?: (data: { source: string; target: string; weather_weight: number; topology: TopologyData }) => void;
  onTimeUpdate?: (data: TimeStatus & { topology: TopologyData }) => void;
}

export function useSSE(handlers: SSEHandlers, enabled: boolean = true) {
  const connect = useCallback(() => {
    if (!enabled) return null;

    const eventSource = new EventSource('/api/sse');

    eventSource.addEventListener('topology_update', (event) => {
      try {
        const data = JSON.parse(event.data) as TopologyData;
        handlers.onTopologyUpdate?.(data);
      } catch (e) {
        console.error('Failed to parse topology update:', e);
      }
    });

    eventSource.addEventListener('path_update', (event) => {
      try {
        const data = JSON.parse(event.data) as PathResult;
        handlers.onPathUpdate?.(data);
      } catch (e) {
        console.error('Failed to parse path update:', e);
      }
    });

    eventSource.addEventListener('weather_update', (event) => {
      try {
        const data = JSON.parse(event.data) as { source: string; target: string; weather_weight: number; topology: TopologyData };
        handlers.onWeatherUpdate?.(data);
      } catch (e) {
        console.error('Failed to parse weather update:', e);
      }
    });

    eventSource.addEventListener('time_update', (event) => {
      try {
        const data = JSON.parse(event.data) as TimeStatus & { topology: TopologyData };
        handlers.onTimeUpdate?.(data);
      } catch (e) {
        console.error('Failed to parse time update:', e);
      }
    });

    eventSource.addEventListener('error', (error) => {
      console.error('SSE connection error:', error);
    });

    return eventSource;
  }, [handlers, enabled]);

  useEffect(() => {
    const eventSource = connect();
    return () => {
      eventSource?.close();
    };
  }, [connect]);
}

