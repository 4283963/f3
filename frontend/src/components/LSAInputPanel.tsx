import { useState } from 'react';
import { loadLSA, getSampleLSA, clearTopology } from '../services/api';

interface LSAInputPanelProps {
  onLoad: () => void;
}

export default function LSAInputPanel({ onLoad }: LSAInputPanelProps) {
  const [lsaText, setLsaText] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLoadSample = async () => {
    try {
      setIsLoading(true);
      const sample = await getSampleLSA();
      setLsaText(JSON.stringify(sample, null, 2));
      setStatus('示例数据已加载');
    } catch (error) {
      setStatus('加载示例数据失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      setIsLoading(true);
      setStatus('正在解析...');
      const lsaData = JSON.parse(lsaText);
      const result = await loadLSA(lsaData);
      setStatus(`加载成功: ${result.message}`);
      onLoad();
    } catch (error) {
      if (error instanceof SyntaxError) {
        setStatus('JSON 格式错误: ' + error.message);
      } else {
        setStatus('加载失败: ' + (error as Error).message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      setIsLoading(true);
      await clearTopology();
      setLsaText('');
      setStatus('拓扑已清空');
      onLoad();
    } catch (error) {
      setStatus('清空失败');
    } finally {
      setIsLoading(false);
    }
  };

  const validateJSON = () => {
    try {
      JSON.parse(lsaText);
      setStatus('JSON 格式正确');
    } catch (error) {
      setStatus('JSON 格式错误: ' + (error as SyntaxError).message);
    }
  };

  return (
    <div className="panel lsa-panel">
      <h3>LSA 报文输入</h3>
      
      <div className="panel-actions">
        <button onClick={handleLoadSample} disabled={isLoading}>
          加载示例
        </button>
        <button onClick={validateJSON} disabled={isLoading || !lsaText}>
          验证格式
        </button>
        <button onClick={handleClear} disabled={isLoading}>
          清空拓扑
        </button>
      </div>

      <textarea
        className="lsa-textarea"
        value={lsaText}
        onChange={(e) => setLsaText(e.target.value)}
        placeholder='请输入 OSPF LSA 格式的 JSON 数据...'
        spellCheck={false}
      />

      <div className="panel-actions">
        <button 
          className="primary" 
          onClick={handleSubmit} 
          disabled={isLoading || !lsaText}
        >
          {isLoading ? '处理中...' : '提交拓扑'}
        </button>
      </div>

      {status && (
        <div className={`status-message ${status.includes('成功') || status.includes('正确') ? 'success' : 'error'}`}>
          {status}
        </div>
      )}

      <div className="lsa-format-info">
        <h4>LSA JSON 格式说明:</h4>
        <pre>{`{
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
}`}</pre>
      </div>
    </div>
  );
}
