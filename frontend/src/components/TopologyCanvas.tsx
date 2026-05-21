import { useRef, useEffect, useState, useCallback } from 'react';
import type { NodeData, EdgeData, TopologyData, PathResult } from '../types';

interface NodePosition {
  x: number;
  y: number;
}

interface TopologyCanvasProps {
  topology: TopologyData;
  highlightedPath: PathResult | null;
  selectedSource: string | null;
  selectedTarget: string | null;
  onNodeSelect: (nodeId: string, type: 'source' | 'target') => void;
}

export default function TopologyCanvas({
  topology,
  highlightedPath,
  selectedSource,
  selectedTarget,
  onNodeSelect,
}: TopologyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [nodePositions, setNodePositions] = useState<Map<string, NodePosition>>(new Map());
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const NODE_RADIUS = 28;

  const initNodePositions = useCallback(() => {
    const positions = new Map<string, NodePosition>();
    const nodes = topology.nodes;
    const padding = 80;
    const width = canvasSize.width - padding * 2;
    const height = canvasSize.height - padding * 2;

    if (nodes.length === 0) return positions;

    if (nodes.length <= 6) {
      const centerX = canvasSize.width / 2;
      const centerY = canvasSize.height / 2;
      const radius = Math.min(width, height) / 2.5;

      nodes.forEach((node, index) => {
        const angle = (2 * Math.PI * index) / nodes.length - Math.PI / 2;
        positions.set(node.id, {
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle),
        });
      });
    } else {
      const cols = Math.ceil(Math.sqrt(nodes.length));
      const rows = Math.ceil(nodes.length / cols);
      const cellWidth = width / (cols - 1 || 1);
      const cellHeight = height / (rows - 1 || 1);

      nodes.forEach((node, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        positions.set(node.id, {
          x: padding + col * cellWidth,
          y: padding + row * cellHeight,
        });
      });
    }

    return positions;
  }, [topology.nodes, canvasSize]);

  useEffect(() => {
    const newPositions = initNodePositions();
    setNodePositions(newPositions);
  }, [topology.nodes.length, initNodePositions]);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const getEdgeColor = (edge: EdgeData) => {
    if (highlightedPath) {
      const pathEdges = highlightedPath.edges;
      const isInPath = pathEdges.some(
        (pe) =>
          (pe.source === edge.source && pe.target === edge.target) ||
          (pe.source === edge.target && pe.target === edge.source)
      );
      if (isInPath) {
        return { color: '#ef4444', width: 4, dash: false };
      }
    }

    const weight = edge.weather_weight;
    if (weight >= 2.0) return { color: '#dc2626', width: 3, dash: false };
    if (weight >= 1.5) return { color: '#f59e0b', width: 2.5, dash: false };
    if (weight >= 1.2) return { color: '#eab308', width: 2, dash: false };
    if (weight <= 0.5) return { color: '#22c55e', width: 2, dash: true };
    return { color: '#64748b', width: 2, dash: false };
  };

  const getNodeColor = (node: NodeData) => {
    if (node.id === selectedSource) return { fill: '#3b82f6', stroke: '#1d4ed8' };
    if (node.id === selectedTarget) return { fill: '#ef4444', stroke: '#b91c1c' };
    if (hoveredNode === node.id) return { fill: '#60a5fa', stroke: '#2563eb' };
    if (highlightedPath?.path.includes(node.id)) return { fill: '#f87171', stroke: '#dc2626' };
    return { fill: '#0ea5e9', stroke: '#0284c7' };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    topology.edges.forEach((edge) => {
      const sourcePos = nodePositions.get(edge.source);
      const targetPos = nodePositions.get(edge.target);
      if (!sourcePos || !targetPos) return;

      const edgeStyle = getEdgeColor(edge);

      ctx.beginPath();
      ctx.moveTo(sourcePos.x, sourcePos.y);
      ctx.lineTo(targetPos.x, targetPos.y);
      ctx.strokeStyle = edgeStyle.color;
      ctx.lineWidth = edgeStyle.width;
      if (edgeStyle.dash) {
        ctx.setLineDash([8, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const midX = (sourcePos.x + targetPos.x) / 2;
      const midY = (sourcePos.y + targetPos.y) / 2;

      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const label = `${edge.distance}km (${edge.weather_weight.toFixed(1)}x)`;
      const labelWidth = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(midX - labelWidth / 2 - 4, midY - 8, labelWidth + 8, 16);
      ctx.fillStyle = edgeStyle.color;
      ctx.fillText(label, midX, midY);
    });

    topology.nodes.forEach((node) => {
      const pos = nodePositions.get(node.id);
      if (!pos) return;

      const colors = getNodeColor(node);

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, NODE_RADIUS, 0, 2 * Math.PI);
      ctx.fillStyle = colors.fill;
      ctx.fill();
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.id, pos.x, pos.y);

      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText(node.name, pos.x, pos.y + NODE_RADIUS + 14);
    });

    if (hoveredNode) {
      const pos = nodePositions.get(hoveredNode);
      const node = topology.nodes.find((n) => n.id === hoveredNode);
      if (pos && node) {
        ctx.font = '11px sans-serif';
        const info = `${node.name} (${node.id})`;
        const infoWidth = ctx.measureText(info).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(pos.x - infoWidth / 2 - 8, pos.y - NODE_RADIUS - 32, infoWidth + 16, 22);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(info, pos.x, pos.y - NODE_RADIUS - 21);
      }
    }
  }, [topology, nodePositions, highlightedPath, selectedSource, selectedTarget, hoveredNode]);

  const getNodeAtPosition = (x: number, y: number): string | null => {
    for (const [nodeId, pos] of nodePositions.entries()) {
      const dx = x - pos.x;
      const dy = y - pos.y;
      if (Math.sqrt(dx * dx + dy * dy) <= NODE_RADIUS) {
        return nodeId;
      }
    }
    return null;
  };

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoords(e);
    const nodeId = getNodeAtPosition(x, y);
    if (nodeId) {
      const pos = nodePositions.get(nodeId);
      if (pos) {
        dragOffsetRef.current = { x: x - pos.x, y: y - pos.y };
        setDraggingNode(nodeId);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoords(e);

    if (draggingNode) {
      setNodePositions((prev) => {
        const newPositions = new Map(prev);
        newPositions.set(draggingNode, {
          x: x - dragOffsetRef.current.x,
          y: y - dragOffsetRef.current.y,
        });
        return newPositions;
      });
    } else {
      const hovered = getNodeAtPosition(x, y);
      setHoveredNode(hovered);
    }
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoords(e);
    const nodeId = getNodeAtPosition(x, y);
    if (nodeId) {
      if (!selectedSource || (selectedSource && selectedTarget)) {
        onNodeSelect(nodeId, 'source');
      } else {
        onNodeSelect(nodeId, 'target');
      }
    }
  };

  return (
    <div ref={containerRef} className="canvas-container">
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
      />
      <div className="canvas-legend">
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#3b82f6' }}></span>
          <span>起点</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#ef4444' }}></span>
          <span>终点</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#22c55e' }}></span>
          <span>天气良好 (&lt;0.5x)</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#64748b' }}></span>
          <span>正常 (1.0x)</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#eab308' }}></span>
          <span>小雨 (1.2x)</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#f59e0b' }}></span>
          <span>中雨 (1.5x)</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#dc2626' }}></span>
          <span>暴雨 (≥2.0x)</span>
        </div>
      </div>
      <div className="canvas-hint">
        提示：双击节点选择起点/终点，拖拽节点可调整位置
      </div>
    </div>
  );
}
