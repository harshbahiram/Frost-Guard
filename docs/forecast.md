# Frost Guard live forecast

Authenticated GET /farmers/me/forecast retrieves actual weather using the signed-in profile's coordinates. The API returns 401 for missing identity, 404 for missing profile and 503 when no recent usable weather is available. Coordinates are rounded to two decimals for weather requests and cache keys. On-demand reads and the hourly worker share the cache. The paid weather provider option and deployment instructions are in docs/production.md.

## Interpret the report

The report covers the current UTC hour and the next 47 hourly slots. Time stamps
use UTC. The frontend displays IST while Sydney is the AWS deployment region.
An hourly sample represents the slot starting at its timestamp. Window ends are
exclusive and estimated to hourly resolution. The risk windows join neighboring
hours with the same non-low severity. Forecast air temperature at two metres
does not measure frost at ground or leaf level.

The prototype uses the BRD's illustrative thresholds in app/engines/frost.py.
At or below 2 °C the weather risk is High. At or below 4 °C it is also High
during darkness with wind at most 5 km/h and cloud cover at most 25%. Otherwise
up to 6 °C is Medium and warmer is Low. These wind and cloud settings are design
assumptions. Recognized sensitive crops promote Medium to High only. This keeps
warm forecasts at Low for every crop. Other names use the weather baseline.
Rules have no measured accuracy or calibration. They do not diagnose cold waves
or estimate damage. Validate locally before using the prototype for farm decisions.

- weather_risk is the peak before crop adjustment. crop_risk maps each crop to its peak.
- risk is the highest adjusted level, or the weather level for livestock-only accounts.
- hourly gives time, temperature, wind, daylight, cloud cover, severity and reason.
- windows contains start, end_exclusive, min_c, risk and reasons. An empty list means
  no alert windows in a complete forecast. Missing data never becomes Low.
- fetched_at is the retrieval time, not the numerical model initialization time.
- data_status is live, live_uncached, cached or stale. Show the time and a stale
  warning prominently whenever stale is true. Do not trigger delivery from stale data.
- alert_eligible indicates a fresh Medium or High forecast. Delivery still requires
  consent, scheduling and deduplication in the alert feature.

## Provider and caching

Weather data by [Open-Meteo](https://open-meteo.com/) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Frost Guard selects
hours, converts timestamps and calculates experimental risk levels. Keep attribution
visible in the dashboard. Review [API terms](https://open-meteo.com/en/terms) and
[hourly variable documentation](https://open-meteo.com/en/docs) before wider use.

Coordinates are rounded to two decimals before an external call. No farmer name,
identifier or crop list is sent. The cache groups shared weather by hashed rounded
location. The hash is a lookup key, not an anonymization guarantee. Confirm the
consent notice covers location sharing before accepting real registrations.
A 55-hour provider response allows reselecting the current 48 hours after a failed
refresh. Weather data is reused for an hour, then refreshed on demand. Complete
cached forecasts less than six hours old can be displayed as stale on a provider
failure. Older entries are rejected even if DynamoDB TTL cleanup has not yet run.
The cache stores no crops or computed risk. Each request reapplies the farm's rules.
