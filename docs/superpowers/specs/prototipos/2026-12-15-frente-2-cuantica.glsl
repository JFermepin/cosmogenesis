float pulse(float len) { return tr < 0.0 ? 0.0 : exp(-tr * len) * min(1.0, tr * 12.0); }
// Red de espuma: bordes de Voronoi que se mecen; x = cuanto es borde, y = azar de la celda.
float2 foamNet(float2 p) {
  float2 q = p / 15.0;
  float2 g = floor(q); float2 f = q - g;
  float d1 = 9.0; float d2 = 9.0; float hid = 0.0;
  for (int i = 0; i < 9; ++i) {
    float fi = float(i);
    float2 o = float2(mod(fi, 3.0) - 1.0, floor(fi / 3.0) - 1.0);
    float2 h = float2(hash21(g + o), hash21(g + o + 31.7));
    h = 0.5 + 0.38 * sin(clk * 0.5 + 6.28 * h);
    float d = length(o + h - f);
    if (d < d1) { d2 = d1; d1 = d; hid = hash21(g + o + 7.3); } else if (d < d2) { d2 = d; }
  }
  float e = (d2 - d1) * 15.0;
  return float2(exp(-e * e / 1.4), hid);
}

// Oleada de la caza: sale de la burbuja cazada a los 2,4 s de cada ciclo de 6.
float catchWave(float2 p) {
  float c = mod(clk, 6.0) - 2.4;
  if (c < 0.0 || c > 2.2) return 0.0;
  float d = length(p - float2(0.27 * width, 0.28 * 130.0));
  float x = (d - c * 52.0) / 9.0;
  return exp(-x * x) * (1.0 - c / 2.2);
}
// Poros: discos oscuros de borde suave, en grupos, que se abren y se cierran.
float pores(float2 p, float open) {
  float s = 0.0;
  float2 g = floor(p / 11.0);
  for (int i = 0; i < 9; ++i) {
    float fi = float(i);
    float2 o = g + float2(mod(fi, 3.0) - 1.0, floor(fi / 3.0) - 1.0);
    float h = hash21(o); float h2 = hash21(o + 9.1);
    float2 c = (o + float2(0.2 + 0.6 * h, 0.2 + 0.6 * h2)) * 11.0;
    float group = smoothstep(-0.25, 0.4, sin(o.x * 0.9 + clk * 0.21) * sin(o.y * 0.8 - clk * 0.17 + 1.0));
    float beat = 0.6 + 0.4 * sin(clk * (0.8 + h) + h2 * 6.28);
    float rr = (2.2 + 3.4 * h2) * clamp(group * beat + open, 0.0, 1.0);
    if (rr > 0.6) s = max(s, 1.0 - smoothstep(rr - 0.9, rr + 0.5, length(p - c)));
  }
  return s;
}

// Oleada dirigida: va de la burbuja cazada a donde brota la segunda (llega en 1,1 s) y deja los
// poros abiertos un momento detras del frente.
float aimedWave(float2 p) {
  float c = mod(clk, 6.0) - 2.4;
  if (c < 0.0 || c > 2.6) return 0.0;
  float2 from = float2(0.27 * width, 0.28 * 130.0);
  float2 to = float2(0.7 * width, 0.6 * 130.0);
  float2 dir = normalize(to - from);
  float2 q = p - from;
  float along = dot(q, dir); float side = dot(q, float2(-dir.y, dir.x));
  float behind = c * 54.0 - length(q);
  float front = smoothstep(-5.0, 2.0, behind) * exp(-max(0.0, behind) / 26.0);
  float lane = exp(-side * side / 420.0) * smoothstep(-14.0, 2.0, along) * (1.0 - smoothstep(58.0, 72.0, along));
  return front * (0.25 + 0.95 * lane) * (1.0 - smoothstep(1.5, 2.6, c));
}
// El hueco donde nace la segunda: se abre justo antes de que aparezca su anillo.
float nest(float2 p) {
  float c = mod(clk, 6.0) - 2.4;
  float o = smoothstep(0.75, 1.15, c) * (1.0 - smoothstep(1.3, 2.0, c));
  float rr = 13.0 * o;
  return o <= 0.0 ? 0.0 : 1.0 - smoothstep(rr - 1.5, rr + 1.0, length(p - float2(0.7 * width, 0.6 * 130.0)));
}
float bigPores(float2 p, float open) {
  float s = 0.0; float2 g = floor(p / 11.0);
  for (int i = 0; i < 9; ++i) {
    float fi = float(i);
    float2 o = g + float2(mod(fi, 3.0) - 1.0, floor(fi / 3.0) - 1.0);
    float h = hash21(o); float h2 = hash21(o + 9.1);
    float2 c = (o + float2(0.2 + 0.6 * h, 0.2 + 0.6 * h2)) * 11.0;
    float group = smoothstep(-0.25, 0.4, sin(o.x * 0.9 + clk * 0.12) * sin(o.y * 0.8 - clk * 0.1 + 1.0));
    float rest = group * (0.65 + 0.2 * sin(clk * (0.5 + 0.5 * h) + h2 * 6.28));
    float rr = (2.2 + 3.0 * h2) * rest * (1.0 - min(1.0, open)) + (4.2 + 3.6 * h2) * min(1.1, open);
    if (rr > 0.6) s = max(s, 1.0 - smoothstep(rr - 0.9, rr + 0.5, length(p - c)));
  }
  return s;
}
float upLight(float2 cell, float v) {
  float2 p = cell + 0.5; float r = length(p - center) / width;
  v = v * 0.82 + 0.05;
  if (up[3] > 0.0) v += pulse(2.2) * 0.35;
  if (up[2] > 0.0) v = v * (1.0 - 0.18 * up[2]) + pulse(3.0) * 0.35;
  if (up[4] > 0.0) {
    float w = aimedWave(p);
    v *= 1.0 - 0.88 * up[4] * max(bigPores(p, w + pulse(1.8)), nest(p));
  }
  if (up[5] > 0.0) {
    float w = catchWave(p);
    v *= 1.0 - 0.8 * up[5] * pores(p, w + pulse(1.8));
    v += 0.15 * w * up[5];
  }
  return v;
}
float3 upTint(float3 color, float level, float2 cell) {
  if (up[3] > 0.0) {
    // Las crestas del plasma cuajan: solo los niveles altos, en zonas que derivan despacio.
    float2 p = cell + 0.5;
    float zone = 0.5 + 0.5 * sin(p.x * 0.06 + clk * 0.15 + 1.5 * sin(p.y * 0.04 - clk * 0.1));
    float th = bayer2(0.5 * cell) * 0.25 + bayer2(cell) + 0.03125;
    float amount = up[3] * smoothstep(0.25, 0.75, zone + pulse(1.2) * 0.6);
    if (level > 2.5 && amount > th) {
      color = level > 4.5 ? float3(1.0, 0.82, 0.91) : (level > 3.5 ? float3(1.0, 0.31, 0.6) : float3(0.62, 0.18, 0.55));
    }
  }
  return color;
}
