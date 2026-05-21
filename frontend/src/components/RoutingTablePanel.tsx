import { useState, useEffect } from 'react';
import { getRoutingTable, getShortestPath, updateWeather, deleteNode, deleteEdge } from '../services/api';
import type { RoutingEntry, PathResult, NodeData, EdgeData } from '../types';

interface RoutingTablePanelProps {
  nodes: NodeData[];
  edges: EdgeData[];
  sourceNode: string | null;
  targetNode: string | null;
  onPathCalculated: (path: PathResult | null) => void;
  onTopologyChange: () => void;
}

interface ExtendedRoutingEntry extends RoutingEntry {
  reachable?: boolean;
}

export default function RoutingTablePanel({
  nodes,
  edges,
  sourceNode,
  targetNode,
  onPathCalculated,
  onTopologyChange,
}: RoutingTablePanelProps) {
  const [routingTable, setRoutingTable] = useState<ExtendedRoutingEntry[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>('');
  const [pathResult, setPathResult] = useState<(PathResult & { reachable?: boolean; message?: string; error?: string }) | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedEdge, setSelectedEdge] = useState<{ source: string; target: string } | null>(null);
  const [weatherWeight, setWeatherWeight] = useState(1.0);
  const [nodeToDelete, setNodeToDelete] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (nodes.length > 0 && !selectedSource) {
      setSelectedSource(nodes[0].id);
    }
  }, [nodes, selectedSource]);

  useEffect(() => {
    if (selectedSource) {
      fetchRoutingTable();
    }
  }, [selectedSource, edges.length]);

  useEffect(() => {
    if (sourceNode) {
      setSelectedSource(sourceNode);
    }
  }, [sourceNode]);

  useEffect(() => {
    if (sourceNode && targetNode) {
      calculatePath();
    }
  }, [sourceNode, targetNode]);

  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => setErrorMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  const fetchRoutingTable = async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const result = await getRoutingTable(selectedSource);
      if (result.error) {
        setErrorMessage(result.error);
      }
      setRoutingTable(result.routing_table as ExtendedRoutingEntry[]);
    } catch (error) {
      setErrorMessage('获取路由表失败: ' + (error as Error).message);
      setRoutingTable([]);
    } finally {
      setIsLoading(false);
    }
  };

  const calculatePath = async () => {
    if (!sourceNode || !targetNode) return;
    try {
      setIsLoading(true);
      setErrorMessage('');
      const result = await getShortestPath(sourceNode, targetNode);
      setPathResult(result);
      if (!result.reachable) {
        setErrorMessage(result.message || '两点之间无可达路径');
        onPathCalculated(null);
      } else {
        onPathCalculated(result);
      }
    } catch (error) {
      setErrorMessage('路径计算失败: ' + (error as Error).message);
      setPathResult(null);
      onPathCalculated(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateWeather = async () => {
    if (!selectedEdge) return;
    try {
      setIsLoading(true);
      setErrorMessage('');
      await updateWeather(selectedEdge.source, selectedEdge.target, weatherWeight);
      onTopologyChange();
      await fetchRoutingTable();
    } catch (error) {
      setErrorMessage('更新天气失败: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!nodeToDelete) return;
    if (!confirm(`确定要删除节点 ${nodeToDelete} 吗？这可能导致网络变为非连通状态。`)) {
      return;
    }
    try {
      setIsLoading(true);
      setErrorMessage('');
      const result = await deleteNode(nodeToDelete);
      setNodeToDelete('');
      setPathResult(null);
      onTopologyChange();
      setErrorMessage('节点删除成功: ' + result.message);
    } catch (error) {
      setErrorMessage('删除节点失败: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteEdge = async () => {
    if (!selectedEdge) return;
    if (!confirm(`确定要删除链路 ${selectedEdge.source} ↔ ${selectedEdge.target} 吗？`)) {
      return;
    }
    try {
      setIsLoading(true);
      setErrorMessage('');
      const result = await deleteEdge(selectedEdge.source, selectedEdge.target);
      setSelectedEdge(null);
      setPathResult(null);
      onTopologyChange();
      await fetchRoutingTable();
      setErrorMessage('链路删除成功: ' + result.message);
    } catch (error) {
      setErrorMessage('删除链路失败: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="panel routing-panel">
      <h3>路由计算与路由表</h3>

      {errorMessage && (
        <div className={`status-message ${errorMessage.includes('成功') ? 'success' : 'error'}`}>
          {errorMessage}
        </div>
      )}

      <div className="form-group">
        <label>源节点:</label>
        <select
          value={selectedSource}
          onChange={(e) => setSelectedSource(e.target.value)}
          disabled={nodes.length === 0 || isLoading}
        >
          <option value="">请选择</option>
          {nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.id} - {node.name}
            </option>
          ))}
        </select>
      </div>

      {pathResult && (
        <div className={`path-result ${pathResult.reachable === false ? 'path-unreachable' : ''}`}>
          <h4>最短路径计算结果</h4>
          {pathResult.reachable ? (
            <div className="path-info">
              <div className="path-row">
                <span>路径:</span>
                <span className="path-nodes">{pathResult.path?.join(' → ')}</span>
              </div>
              <div className="path-row">
                <span>总权重:</span>
                <span className="highlight">{pathResult.total_weight?.toFixed(2)}</span>
              </div>
              <div className="path-row">
                <span>跳数:</span>
                <span>{pathResult.hop_count}</span>
              </div>
            </div>
          ) : (
            <div className="path-unreachable-message">
              ⚠️ {pathResult.message || '无可达路径'}
            </div>
          )}
        </div>
      )}

      <div className="weather-control">
        <h4>链路管理</h4>
        <div className="form-group">
          <label>选择链路:</label>
          <select
            value={selectedEdge ? `${selectedEdge.source}-${selectedEdge.target}` : ''}
            onChange={(e) => {
              if (e.target.value) {
                const [source, target] = e.target.value.split('-');
                setSelectedEdge({ source, target });
                const edge = edges.find(
                  (ed) =>
                    (ed.source === source && ed.target === target) ||
                    (ed.source === target && ed.target === source)
                );
                if (edge) {
                  setWeatherWeight(edge.weather_weight);
                }
              } else {
                setSelectedEdge(null);
              }
            }}
            disabled={edges.length === 0 || isLoading}
          >
            <option value="">请选择链路</option>
            {edges.map((edge, index) => (
              <option key={index} value={`${edge.source}-${edge.target}`}>
                {edge.source} ↔ {edge.target} ({edge.distance}km)
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>天气权重 (0.1 - 10.0):</label>
          <input
            type="range"
            min="0.1"
            max="10"
            step="0.1"
            value={weatherWeight}
            onChange={(e) => setWeatherWeight(parseFloat(e.target.value))}
            disabled={!selectedEdge || isLoading}
          />
          <span className="slider-value">{weatherWeight.toFixed(1)}x</span>
        </div>
        <div className="button-group">
          <button
            onClick={handleUpdateWeather}
            disabled={!selectedEdge || isLoading}
            className="primary"
          >
            应用天气
          </button>
          <button
            onClick={handleDeleteEdge}
            disabled={!selectedEdge || isLoading}
            className="danger"
          >
            删除链路
          </button>
        </div>
      </div>

      <div className="node-delete-control">
        <h4>节点管理</h4>
        <div className="form-group">
          <label>删除节点:</label>
          <select
            value={nodeToDelete}
            onChange={(e) => setNodeToDelete(e.target.value)}
            disabled={nodes.length === 0 || isLoading}
          >
            <option value="">选择要删除的节点</option>
            {nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.id} - {node.name}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={handleDeleteNode}
          disabled={!nodeToDelete || isLoading}
          className="danger"
        >
          删除节点
        </button>
      </div>

      <div className="routing-table-container">
        <h4>路由表 (源: {selectedSource || '未选择'})</h4>
        {isLoading ? (
          <div className="loading">加载中...</div>
        ) : routingTable.length > 0 ? (
          <table className="routing-table">
            <thead>
              <tr>
                <th>目的</th>
                <th>下一跳</th>
                <th>权重</th>
                <th>跳数</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {routingTable.map((entry, index) => (
                <tr key={index} className={entry.reachable === false ? 'unreachable' : ''}>
                  <td title={entry.destination_name}>{entry.destination}</td>
                  <td title={entry.next_hop_name || '-'}>{entry.next_hop || '-'}</td>
                  <td>{entry.total_weight != null ? entry.total_weight.toFixed(1) : '-'}</td>
                  <td>{entry.hop_count != null ? entry.hop_count : '-'}</td>
                  <td>
                    {entry.reachable === false ? (
                      <span className="status-badge unreachable">不可达</span>
                    ) : (
                      <span className="status-badge reachable">可达</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty-state">暂无路由数据</div>
        )}
      </div>
    </div>
  );
}
