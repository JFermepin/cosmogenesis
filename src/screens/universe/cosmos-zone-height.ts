/** Alto de la zona del cosmos: ~196 dp, menos en teléfonos chicos para que entren las tarjetas. */
export function cosmosZoneHeight(windowHeight: number): number {
  return Math.round(Math.min(196, Math.max(140, windowHeight * 0.24)));
}
