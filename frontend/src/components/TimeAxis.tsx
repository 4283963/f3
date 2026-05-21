import { useState, useEffect, useCallback } from 'react';
import {
  getTimeStatus,
  setTimeHour,
  togglePlayback,
  resetTime,
  setPlaySpeed,
  generateSampleScenario,
  type TimeStatus,
} from '../services/api';

interface TimeAxisProps {
  topologyLoaded: boolean;
  onTimeUpdate?: (data: TimeStatus & { topology?: any }) => void;
}

export default function TimeAxis({ topologyLoaded, onTimeUpdate }: TimeAxisProps) {
  const [timeStatus, setTimeStatus] = useState<TimeStatus | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeedState] = useState(1.0);
  const [isLoading, setIsLoading] = useState(false);

  const fetchTimeStatus = useCallback(async () => {
    if (topologyLoaded) {
      try {
        const status = await getTimeStatus();
        setTimeStatus(status);
        setIsPlaying(status.is_playing);
        setPlaySpeedState(status.play_speed);
      } catch (error) {
        console.error('Failed to fetch time status:', error);
      }
    }
  }, [topologyLoaded]);

  useEffect(() => {
    fetchTimeStatus();
  }, [fetchTimeStatus]);

  const handleHourChange = async (hour: number) => {
    if (!timeStatus) return;
    try {
      setIsLoading(true);
      const result = await setTimeHour(hour);
      setTimeStatus(result);
      onTimeUpdate?.(result);
    } catch (error) {
      console.error('Failed to set hour:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePlay = async () => {
    try {
      setIsLoading(true);
      const result = await togglePlayback(playSpeed);
      setIsPlaying(result.is_playing);
      setTimeStatus(result);
    } catch (error) {
      console.error('Failed to toggle playback:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSpeedChange = async (speed: number) => {
    try {
      setIsLoading(true);
      const result = await setPlaySpeed(speed);
      setPlaySpeedState(speed);
      setTimeStatus(result);
    } catch (error) {
      console.error('Failed to set speed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    try {
      setIsLoading(true);
      const result = await resetTime();
      setTimeStatus(result);
      setIsPlaying(false);
      onTimeUpdate?.(result);
    } catch (error) {
      console.error('Failed to reset time:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateScenario = async () => {
    try {
      setIsLoading(true);
      const result = await generateSampleScenario();
      await fetchTimeStatus();
      onTimeUpdate?.(result as any);
    } catch (error) {
      console.error('Failed to generate scenario:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatHour = (hour: number) => {
    return `${hour.toString().padStart(2, '0')}:00`;
  };

  const getWeatherColor = (weight: number) => {
    if (weight >= 2.0) return '#dc2626';
    if (weight >= 1.5) return '#f59e0b';
    if (weight >= 1.2) return '#eab308';
    if (weight <= 0.8) return '#22c55e';
    return '#64748b';
  };

  if (!topologyLoaded || !timeStatus) {
    return (
      <div className="time-axis-container disabled">
        <div className="time-axis-placeholder">
          请先加载拓扑数据以启用时序演流功能
        </div>
      </div>
    );
  }

  return (
    <div className="time-axis-container">
      <div className="time-axis-header">
        <div className="time-display">
          <span className="time-label">当前时间</span>
          <span className="time-value">{formatHour(timeStatus.current_hour)}</span>
          {isPlaying && <span className="playing-indicator">● 播放中</span>}
        </div>

        <div className="time-controls">
          <button
            className="control-btn"
            onClick={handleTogglePlay}
            disabled={isLoading}
            title={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <button
            className="control-btn"
            onClick={handleReset}
            disabled={isLoading}
            title="重置"
          >
            ⟲
          </button>

          <div className="speed-control">
            <span className="speed-label">速度</span>
            <select
              value={playSpeed}
              onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
              disabled={isLoading}
            >
              <option value="0.5">0.5x</option>
              <option value="1">1x</option>
              <option value="2">2x</option>
              <option value="4">4x</option>
            </select>
          </div>

          <button
            className="control-btn scenario-btn"
            onClick={handleGenerateScenario}
            disabled={isLoading}
            title="生成示例天气场景"
          >
            🌤 示例场景
          </button>
        </div>
      </div>

      <div className="time-slider-container">
        <input
          type="range"
          min="0"
          max="23"
          value={timeStatus.current_hour}
          onChange={(e) => handleHourChange(parseInt(e.target.value))}
          className="time-slider"
          disabled={isLoading}
        />
        <div className="time-marks">
          {[0, 6, 12, 18, 23].map((hour) => (
            <span key={hour} className="time-mark">{formatHour(hour)}</span>
          ))}
        </div>
      </div>

      <div className="weather-preview">
        <div className="weather-preview-title">
          <span>链路天气状况</span>
          <span className="weather-preview-hint">当前时段各链路权重</span>
        </div>
        <div className="weather-bars">
          {timeStatus.current_weights.slice(0, 6).map((w, i) => (
            <div key={i} className="weather-bar-item">
              <div className="weather-bar-label">{w.source}-{w.target}</div>
              <div
                className="weather-bar"
                style={{
                  width: `${Math.min(w.weather_weight * 30, 100)}%`,
                  backgroundColor: getWeatherColor(w.weather_weight),
                }}
              />
              <div className="weather-bar-value">{w.weather_weight.toFixed(1)}x</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
