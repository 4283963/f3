import asyncio
import logging
from typing import Set
from sse_starlette.sse import EventSourceResponse
import json

logger = logging.getLogger(__name__)


class SSEManager:
    def __init__(self):
        self.clients: Set[asyncio.Queue] = set()

    async def connect(self) -> EventSourceResponse:
        queue = asyncio.Queue(maxsize=100)
        self.clients.add(queue)
        logger.info(f"SSE client connected. Total clients: {len(self.clients)}")

        async def event_generator():
            try:
                while True:
                    try:
                        data = await queue.get()
                        event_type = data.get("event", "update")
                        event_data = data.get("data", {})

                        try:
                            json_data = json.dumps(event_data)
                        except (TypeError, ValueError) as e:
                            logger.error(f"Failed to serialize SSE data: {e}")
                            continue

                        yield {
                            "event": event_type,
                            "data": json_data
                        }
                    except asyncio.CancelledError:
                        raise
                    except Exception as e:
                        logger.error(f"Error in SSE event generation: {e}")
                        continue
            except asyncio.CancelledError:
                self._remove_client(queue)
                logger.info(f"SSE client disconnected. Total clients: {len(self.clients)}")
            except Exception as e:
                logger.error(f"SSE connection error: {e}")
                self._remove_client(queue)

        return EventSourceResponse(event_generator())

    def _remove_client(self, queue: asyncio.Queue):
        if queue in self.clients:
            try:
                self.clients.remove(queue)
            except KeyError:
                pass

    async def broadcast(self, event_type: str, data: dict):
        message = {"event": event_type, "data": data}
        disconnected_clients = []

        for queue in list(self.clients):
            try:
                if queue.full():
                    try:
                        queue.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                await queue.put(message)
            except Exception as e:
                logger.warning(f"Failed to send SSE message to client: {e}")
                disconnected_clients.append(queue)

        for queue in disconnected_clients:
            self._remove_client(queue)

    async def broadcast_topology_update(self, topology: dict):
        try:
            safe_topology = self._sanitize_data(topology)
            await self.broadcast("topology_update", safe_topology)
        except Exception as e:
            logger.error(f"Failed to broadcast topology update: {e}")

    async def broadcast_path_update(self, path_data: dict):
        try:
            safe_path_data = self._sanitize_data(path_data)
            await self.broadcast("path_update", safe_path_data)
        except Exception as e:
            logger.error(f"Failed to broadcast path update: {e}")

    async def broadcast_weather_update(self, weather_data: dict):
        try:
            safe_weather_data = self._sanitize_data(weather_data)
            await self.broadcast("weather_update", safe_weather_data)
        except Exception as e:
            logger.error(f"Failed to broadcast weather update: {e}")

    async def broadcast_time_update(self, time_data: dict):
        try:
            safe_time_data = self._sanitize_data(time_data)
            await self.broadcast("time_update", safe_time_data)
        except Exception as e:
            logger.error(f"Failed to broadcast time update: {e}")

    async def broadcast_error(self, error_message: str):
        try:
            await self.broadcast("error", {"message": error_message})
        except Exception as e:
            logger.error(f"Failed to broadcast error: {e}")

    def _sanitize_data(self, data: dict) -> dict:
        try:
            json.dumps(data)
            return data
        except (TypeError, ValueError):
            return {"error": "Data serialization failed", "raw": str(data)}

    def get_client_count(self) -> int:
        return len(self.clients)


sse_manager = SSEManager()
