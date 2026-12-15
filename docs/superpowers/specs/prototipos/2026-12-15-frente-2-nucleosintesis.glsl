// 0/1 red de reacciones (frentes / corrientes), 2/3 asimetria (sobrevivientes / islas), 4/5 litio (brasas / marea)
uniform vec3 emb[24];
uniform float tide;
float pulse(float len) { return tr < 0.0 ? 0.0 : exp(-tr * len) * min(1.0, tr * 12.0); }
// Frente de ignicion: banda ondulada que sube; x = filo, y = estela que se enfria detras.
float2 ignition(float2 p) {
  float s = -p.y * 0.0125 + 0.16 * sin(p.x * 0.055 + clk * 0.25) + 0.07 * sin(p.x * 0.13 - clk * 0.4);
  float k = fract(s - clk * 0.16);
  float edge = exp(-pow((k - 0.06) / 0.05, 2.0));
  float tail = smoothstep(0.0, 0.1, k) * exp(-k * 3.2);
  return float2(edge, tail);
}
float current(float2 p) {
  float x = p.x * 0.11 + 1.1 * sin(p.y * 0.045 + clk * 0.9) + 0.5 * sin(p.y * 0.11 + clk * 1.5);
  float s = 0.5 + 0.5 * sin(x);
  return s * s * s * (0.75 + 0.25 * sin(p.y * 0.2 + clk * 3.0 + p.x * 0.1));
}
// Islas de antimateria: manchas que encogen hasta desaparecer y vuelven a formarse en otro lado.
float2 island(float2 p) {
  float g = 0.0; float rim = 0.0;
  for (int i = 0; i < 4; ++i) {
    float fi = float(i);
    float k = clk * 0.085 + fi * 0.25; float n = floor(k); float f = fract(k);
    float2 c = float2(width * (0.12 + 0.76 * hash21(float2(n, fi))), 130.0 * (0.1 + 0.8 * hash21(float2(fi, n + 5.0))));
    float R = 16.0 * smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.2, 1.0, f));
    float a = atan(p.y - c.y, p.x - c.x + 0.001);
    float d = length(p - c) + 2.2 * sin(a * 3.0 + clk * 0.7 + fi) + 1.3 * sin(a * 5.0 - clk);
    if (R > 1.0) {
      g = max(g, 1.0 - smoothstep(R - 2.5, R, d));
      float x = (d - R) / 1.7; rim = max(rim, exp(-x * x) * (0.75 + 0.25 * sin(a * 9.0 + clk * 9.0)));
    }
  }
  return float2(g, rim);
}
float ember(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 24; ++i) {
    float3 e = emb[i];
    if (e.z > 0.0) {
      float2 d = p - e.xy; float b = 0.85 + 0.15 * sin(clk * 1.3 + float(i) * 2.1);
      g += e.z * b * exp(-dot(d, d) / 11.0);
    }
  }
  return min(g, 1.0);
}
float tideAt(float2 p) {
  float top = 130.0 * (1.0 - 0.1 * min(1.0, tide * 3.0)) - 2.0 + 3.5 * sin(p.x * 0.09 + clk * 0.7) + 2.0 * sin(p.x * 0.19 - clk * 1.1);
  return tide <= 0.0 ? 0.0 : clamp((p.y - top) / 9.0, 0.0, 1.0) * (0.35 + 0.65 * tide);
}
// Las chispas del horno que ya son de litio: cada celda de 7 x 7 tiene su turno fijo.
bool lithium(float2 p) { return hash21(floor(p / 7.0) + 51.7) < 0.62 * tide; }
float upLight(float2 cell, float v) {
  float2 p = cell + 0.5; float r = length(p - center) / width;
  if (up[0] > 0.0 && lithium(p)) {
    float k = furnaceField(cell, phase);
    v += (1.0 - fog) * max(0.0, k - 0.36) * 1.1 + 0.2 * max(0.0, k - 0.4);
  }
  if (up[1] > 0.0) v += up[1] * 0.42 * current(p) + pulse(2.4) * 0.35;
  if (up[2] > 0.0) v += pulse(2.4) * 0.5;
  if (up[3] > 0.0) {
    float2 q = island(p);
    v = mix(v, 0.2 + min(v, 0.6) * 0.42, up[3] * q.x) + up[3] * q.y * 0.45 + pulse(2.4) * 0.35;
  }
  if (up[4] > 0.0) v += ember(p) * 0.16;
  if (up[5] > 0.0) v += tideAt(p) * 0.12;
  return v;
}
float3 carmine(float level) {
  return level < 1.5 ? float3(0.36, 0.04, 0.2) : (level < 2.5 ? float3(0.64, 0.07, 0.3) : (level < 3.5 ? float3(0.95, 0.16, 0.42) : float3(1.0, 0.55, 0.66)));
}
// 0 sobre un fenomeno, 1 lejos: las mejoras nunca lo tinen.
float clearOf(float2 p) {
  float k = 1.0;
  for (int i = 0; i < 8; ++i) { if (phenA[i].z > 0.0) k *= phenShade(p, phenA[i], phenB[i]); }
  return smoothstep(0.55, 0.95, k);
}
float3 upTint(float3 color, float level, float2 cell) {
  float2 p = cell + 0.5;
  float th = bayer2(0.5 * cell) * 0.25 + bayer2(cell) + 0.03125;
  float ok = clearOf(p);
  if (up[3] > 0.0) {
    float2 q = island(p);
    if (ok * up[3] * q.x * (1.0 - q.y) > th) color = level < 1.5 ? float3(0.03, 0.17, 0.2) : (level < 2.5 ? float3(0.07, 0.36, 0.38) : (level < 3.5 ? float3(0.14, 0.6, 0.57) : float3(0.25, 0.88, 0.82)));
  }
  if (up[0] > 0.0 && lithium(p) && ok > th && furnaceField(cell, phase) > 0.4) color = carmine(max(level, 2.0));
  if (up[4] > 0.0 && ok * ember(p) * 1.2 > th) color = carmine(min(level, 3.0));
  if (up[5] > 0.0 && ok * tideAt(p) * 0.85 > th) color = carmine(min(level, 3.0));
  return color;
}
