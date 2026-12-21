import { useCallback, useState } from "react";
import type { UserCoordinates } from "../types/pharmacy";

export function useGeolocation() {
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(
    (onSuccess?: (pos: UserCoordinates) => void) => {
      if (!("geolocation" in navigator)) {
        setError("La géolocalisation n'est pas prise en charge sur ce navigateur.");
        return;
      }
      setLocating(true);
      setError(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: UserCoordinates = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setCoords(next);
          setLocating(false);
          onSuccess?.(next);
        },
        (err) => {
          setLocating(false);
          if (err.code === err.PERMISSION_DENIED) {
            setError("Autorisez la localisation pour trier par proximité.");
          } else {
            setError("Position introuvable pour le moment. Réessayez.");
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    },
    []
  );

  const clearLocation = useCallback(() => {
    setCoords(null);
    setError(null);
  }, []);

  return { coords, locating, error, requestLocation, clearLocation };
}
