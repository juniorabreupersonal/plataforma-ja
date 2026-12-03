// Cálculos puros, sem autenticação, persistência ou acesso externo.
// Uma alteração numérica não prova mudança de força, hipertrofia ou desempenho.
export function numeric(value) {
  return typeof value === "number" && Number.isFinite(value);
}
export function compareValue(previous, current) {
  if (!numeric(previous) || !numeric(current)) return { absolute: null, percentage: null, status: "missing" };
  const absolute = Number((current - previous).toFixed(4));
  const percentage = previous === 0 ? null : Number(((current - previous) / Math.abs(previous) * 100).toFixed(2));
  return { absolute, percentage, status: absolute > 0 ? "increase" : absolute < 0 ? "decrease" : "stable" };
}
export function comparable(a, b) {
  if (!a || !b || a.exerciseId !== b.exerciseId || a.variant !== b.variant || a.unit !== b.unit) return false;
  if (a.scale !== b.scale || a.collectionPoint !== b.collectionPoint) return false;
  return true;
}
export function compareSessions(a, b, metric) {
  if (!comparable(a, b)) return { comparable: false, reason: "Exercício, variante, unidade ou escala incompatível.", comparison: null };
  if (!(metric in a) || !(metric in b)) return { comparable: false, reason: "Variável ausente.", comparison: null };
  return { comparable: true, reason: null, comparison: compareValue(a[metric], b[metric]) };
}
export function describeChange(result, phase) {
  if (!result?.comparable) return result?.reason ?? "Dados não comparáveis.";
  const v = result.comparison;
  if (v.status === "missing") return "Dados insuficientes para comparar.";
  if (v.status === "stable") return "Valor registrado estável, sem inferência automática de adaptação.";
  const movement = v.status === "increase" ? "Aumento" : "Redução";
  const suffix = phase === "recovery" ? " Mudança em fase de recuperação programada; não classificar como regressão." : " Mudança numérica; interpretar conforme a periodização e o contexto.";
  return movement + " no valor registrado." + suffix;
}
