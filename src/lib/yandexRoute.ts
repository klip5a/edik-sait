export function createYandexRouteUrl(
  coordinates: readonly [longitude: number, latitude: number],
) {
  const [longitude, latitude] = coordinates
  const routePoints = `~${latitude},${longitude}`
  return `https://yandex.ru/maps/?mode=routes&rtext=${encodeURIComponent(routePoints)}&rtt=auto`
}
