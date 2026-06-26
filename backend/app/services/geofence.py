import math
from shapely.geometry import Point, Polygon as ShapelyPolygon


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great-circle distance between two points on the Earth's surface in meters."""
    R = 6371000.0  # Earth's radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = (math.sin(delta_phi / 2.0) ** 2 +
         math.cos(phi1) * math.cos(phi2) *
         math.sin(delta_lambda / 2.0) ** 2)
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c


def point_in_geofence(lat: float, lon: float, parcel: dict, threshold_m: float = 150.0) -> tuple[bool, float]:
    """Check if the given GPS coordinates are within the parcel's boundary or centroid geofence."""
    poly_dict = parcel.get("parcel_polygon") or parcel.get("polygon")
    if not poly_dict or "coordinates" not in poly_dict:
        return False, float("inf")
    
    try:
        coords = poly_dict["coordinates"]
        if not coords or not coords[0]:
            return False, float("inf")
        
        # In GeoJSON coordinates are [longitude, latitude]
        poly = ShapelyPolygon(coords[0])
        point = Point(lon, lat)
        
        is_inside = poly.contains(point)
        
        # Calculate centroid and distance to centroid in meters
        centroid = poly.centroid
        centroid_lon, centroid_lat = centroid.x, centroid.y
        
        distance_m = haversine_distance(lat, lon, centroid_lat, centroid_lon)
        
        # It's within geofence if it is physically inside the polygon OR within the buffer distance to centroid
        within = is_inside or (distance_m <= threshold_m)
        
        return within, distance_m
    except Exception:
        return False, float("inf")
