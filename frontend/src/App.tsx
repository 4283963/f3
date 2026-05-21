import { useState, useEffect, useCallback } from 'react';
import LSAInputPanel from './components/LSAInputPanel';
import TopologyCanvas from './components/TopologyCanvas';
import RoutingTablePanel from './components/RoutingTablePanel';
import TimeAxis from './components/TimeAxis';
import { getTopology } from './services/api';
import { useSSE } from './hooks/useSSE';
import type { TopologyData, PathResult } from './types';
import type { TimeStatus } from './services/api';
import './App.css';

function App() {
  const [topology, setTopology] = useState<TopologyData>({ nodes: [], edges: [] });
  const [highlightedPath, setHighlightedPath] = useState<PathResult | null>(null);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(true);
  const [currentTimeStatus, setCurrentTimeStatus] = useState<TimeStatus | null>(null);

  const fetchTopology = useCallback(async () => {
    try {
      const data = await getTopology();
      setTopology(data);
    } catch (error) {
      console.error('Failed to fetch topology:', error);
    }
  }, []);

  useEffect(() => {
    fetchTopology();
  }, [fetchTopology]);

  const sseHandlers = {
    onTopologyUpdate: (data: TopologyData) => {
      setTopology(data);
      setHighlightedPath(null);
    },
    onPathUpdate: (data: PathResult) => {
      setHighlightedPath(data);
    },
    onWeatherUpdate: (data: { topology: TopologyData }) => {
      setTopology(data.topology);
    },
    onTimeUpdate: (data: TimeStatus & { topology: TopologyData }) => {
      setCurrentTimeStatus(data);
      if (data.topology) {
        setTopology(data.topology);
      }
    },
  };

  useSSE(sseHandlers, sseConnected);

  const handleNodeSelect = (nodeId: string, type: 'source' | 'target') => {
    if (type === 'source') {
      setSelectedSource(nodeId);
      setSelectedTarget(null);
      setHighlightedPath(null);
    } else {
      setSelectedTarget(nodeId);
    }
  };

  const handlePathCalculated = (path: PathResult | null) => {
    setHighlightedPath(path);
  };

  const handleTimeUpdate = (data: TimeStatus & { topology?: any }) => {
    setCurrentTimeStatus(data);
    if (data.topology) {
      setTopology(data.topology);
    }
  };

  const topologyLoaded = topology.nodes.length > 0;

  return (
    <div className="app">
      <header className="app-header">
        <h1>✈️ 民航路由网络规划系统</h1>
        <div className="header-info">
          {currentTimeStatus && (
            <span className="time-display-header">
              🕐 {currentTimeStatus.current_hour.toString().padStart(2, '0')}:00
              {currentTimeStatus.is_playing && <span className="playing-dot">●</span>}
            </span>
          )}
          <span className={`connection-status ${sseConnected ? 'connected' : 'disconnected'}`}>
            {sseConnected ? '● SSE 已连接' : '○ SSE 未连接'}
          </span>
          <span className="topology-stats">
            节点: {topology.nodes.length} | 链路: {topology.edges.length}
          </span>
        </div>
      </header>

      <TimeAxis topologyLoaded={topologyLoaded} onTimeUpdate={handleTimeUpdate} />

      <main className="app-main">
        <aside className="left-panel">
          <LSAInputPanel onLoad={fetchTopology} />
        </aside>

        <section className="center-panel">
          <TopologyCanvas
            topology={topology}
            highlightedPath={highlightedPath}
            selectedSource={selectedSource}
            selectedTarget={selectedTarget}
            onNodeSelect={handleNodeSelect}
          />
        </section>

        <aside className="right-panel">
          <RoutingTablePanel
            nodes={topology.nodes}
            edges={topology.edges}
            sourceNode={selectedSource}
            targetNode={selectedTarget}
            onPathCalculated={handlePathCalculated}
            onTopologyChange={fetchTopology}
          />
        </aside>
      </main>
    </div>
  );
}

export default App;
