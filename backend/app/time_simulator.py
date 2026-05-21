import asyncio
import logging
from typing import Dict, List, Optional, Callable
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass
class TimeSlotWeather:
    hour: int
    weather_weight: float
    description: str = ""


@dataclass
class EdgeTimeSeries:
    source: str
    target: str
    hourly_weights: List[TimeSlotWeather] = field(default_factory=lambda: [
        TimeSlotWeather(hour=h, weather_weight=1.0, description="晴朗") for h in range(24)
    ])

    def get_weight_at_hour(self, hour: int) -> TimeSlotWeather:
        if 0 <= hour < 24:
            return self.hourly_weights[hour]
        return self.hourly_weights[0]

    def set_weight_at_hour(self, hour: int, weight: float, description: str = ""):
        if 0 <= hour < 24:
            self.hourly_weights[hour] = TimeSlotWeather(
                hour=hour,
                weather_weight=weight,
                description=description or self.hourly_weights[hour].description
            )


class TimeSimulationManager:
    def __init__(self):
        self.current_hour: int = 0
        self.is_playing: bool = False
        self.play_speed: float = 1.0
        self.time_series: Dict[str, EdgeTimeSeries] = {}
        self._play_task: Optional[asyncio.Task] = None
        self._on_time_change_callbacks: List[Callable[[int], None]] = []
        self._on_weather_change_callbacks: List[Callable[[Dict], None]] = []

    def reset(self):
        self.current_hour = 0
        self.is_playing = False
        self.time_series.clear()
        if self._play_task:
            self._play_task.cancel()
            self._play_task = None

    def init_time_series(self, edges: List[Dict]):
        self.time_series.clear()
        for edge in edges:
            key = f"{edge['source']}-{edge['target']}"
            ts = EdgeTimeSeries(source=edge['source'], target=edge['target'])
            base_weight = edge.get('weather_weight', 1.0)
            for h in range(24):
                ts.hourly_weights[h] = TimeSlotWeather(
                    hour=h,
                    weather_weight=base_weight,
                    description="晴朗"
                )
            self.time_series[key] = ts

    def set_edge_hourly_weights(self, source: str, target: str, hourly_data: List[Dict]):
        key = f"{source}-{target}"
        if key not in self.time_series:
            key = f"{target}-{source}"
        if key in self.time_series:
            for item in hourly_data:
                hour = item.get('hour', 0)
                weight = item.get('weather_weight', 1.0)
                desc = item.get('description', '')
                self.time_series[key].set_weight_at_hour(hour, weight, desc)
            return True
        return False

    def get_edge_weight_at_hour(self, source: str, target: str, hour: int) -> Optional[float]:
        key = f"{source}-{target}"
        if key not in self.time_series:
            key = f"{target}-{source}"
        if key in self.time_series:
            return self.time_series[key].get_weight_at_hour(hour).weather_weight
        return None

    def get_all_weights_at_hour(self, hour: int) -> List[Dict]:
        result = []
        for key, ts in self.time_series.items():
            slot = ts.get_weight_at_hour(hour)
            result.append({
                'source': ts.source,
                'target': ts.target,
                'hour': hour,
                'weather_weight': slot.weather_weight,
                'description': slot.description
            })
        return result

    def get_time_series_for_edge(self, source: str, target: str) -> Optional[EdgeTimeSeries]:
        key = f"{source}-{target}"
        if key not in self.time_series:
            key = f"{target}-{source}"
        return self.time_series.get(key)

    def set_current_hour(self, hour: int) -> bool:
        if 0 <= hour < 24:
            self.current_hour = hour
            self._notify_time_change()
            return True
        return False

    def get_current_hour(self) -> int:
        return self.current_hour

    def get_time_series_summary(self) -> Dict:
        return {
            'current_hour': self.current_hour,
            'is_playing': self.is_playing,
            'play_speed': self.play_speed,
            'edge_count': len(self.time_series),
            'current_weights': self.get_all_weights_at_hour(self.current_hour)
        }

    def start_playback(self, speed: float = 1.0):
        self.play_speed = max(0.1, min(speed, 10.0))
        if not self.is_playing:
            self.is_playing = True
            self._play_task = asyncio.create_task(self._play_loop())

    def stop_playback(self):
        self.is_playing = False
        if self._play_task:
            self._play_task.cancel()
            self._play_task = None

    def toggle_playback(self, speed: float = 1.0) -> bool:
        if self.is_playing:
            self.stop_playback()
        else:
            self.start_playback(speed)
        return self.is_playing

    async def _play_loop(self):
        try:
            while self.is_playing:
                await asyncio.sleep(1.0 / self.play_speed)
                self.current_hour = (self.current_hour + 1) % 24
                self._notify_time_change()
        except asyncio.CancelledError:
            self.is_playing = False
        except Exception as e:
            logger.error(f"Playback loop error: {e}")
            self.is_playing = False

    def _notify_time_change(self):
        weights = self.get_all_weights_at_hour(self.current_hour)
        data = {
            'hour': self.current_hour,
            'is_playing': self.is_playing,
            'play_speed': self.play_speed,
            'weights': weights
        }
        for callback in self._on_time_change_callbacks:
            try:
                callback(data)
            except Exception as e:
                logger.error(f"Time change callback error: {e}")

    def on_time_change(self, callback: Callable[[Dict], None]):
        self._on_time_change_callbacks.append(callback)

    def generate_sample_scenario(self):
        thunderstorm_edges = [
            ('PEK', 'SHA'),
            ('SHA', 'CAN'),
            ('CAN', 'SZX'),
        ]

        for source, target in thunderstorm_edges:
            key = f"{source}-{target}"
            if key in self.time_series:
                for h in range(24):
                    if 12 <= h < 18:
                        intensity = 1.0 + (h - 12) * 0.3
                        if h > 15:
                            intensity = 2.5 - (h - 15) * 0.5
                        self.time_series[key].set_weight_at_hour(
                            h, round(intensity, 1),
                            "雷雨" if intensity >= 2.0 else "小雨"
                        )
                    elif 2 <= h < 5:
                        self.time_series[key].set_weight_at_hour(h, 0.8, "夜间晴朗")
                    else:
                        self.time_series[key].set_weight_at_hour(h, 1.0, "晴朗")

        fog_edges = [('PEK', 'CTU'), ('CTU', 'SZX')]
        for source, target in fog_edges:
            key = f"{source}-{target}"
            if key in self.time_series:
                for h in range(24):
                    if 5 <= h < 8:
                        self.time_series[key].set_weight_at_hour(h, 1.8, "大雾")
                    else:
                        self.time_series[key].set_weight_at_hour(h, 1.0, "晴朗")


time_simulator = TimeSimulationManager()
