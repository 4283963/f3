from pydantic import BaseModel, Field
from typing import List, Optional, Dict


class LSANode(BaseModel):
    id: str
    name: Optional[str] = None
    type: Optional[str] = "airport"
    lat: Optional[float] = 0
    lng: Optional[float] = 0


class LSALink(BaseModel):
    source: str
    target: str
    distance: Optional[float] = 100
    weather_weight: Optional[float] = 1.0
    base_cost: Optional[float] = None


class LSAData(BaseModel):
    version: Optional[str] = "1.0"
    area_id: Optional[str] = "0.0.0.0"
    nodes: List[LSANode]
    links: List[LSALink]


class WeatherUpdateRequest(BaseModel):
    source: str
    target: str
    weather_weight: float = Field(..., ge=0.1, le=10.0)


class PathRequest(BaseModel):
    source: str
    target: str


class MultiPathRequest(BaseModel):
    sources: List[str]
    targets: List[str]


class TimeSlotWeatherData(BaseModel):
    hour: int = Field(..., ge=0, le=23)
    weather_weight: float = Field(..., ge=0.1, le=10.0)
    description: Optional[str] = ""


class EdgeTimeSeriesData(BaseModel):
    source: str
    target: str
    hourly_weights: List[TimeSlotWeatherData]


class TimeControlRequest(BaseModel):
    hour: Optional[int] = Field(None, ge=0, le=23)
    speed: Optional[float] = Field(None, ge=0.1, le=10.0)


class BatchTimeSeriesUpdate(BaseModel):
    edges: List[EdgeTimeSeriesData]

