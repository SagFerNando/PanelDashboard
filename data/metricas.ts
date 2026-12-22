import { supabase } from "../data/supabase";

// Fecha en la que comenzaste a registrar usuarios
const FECHA_INICIO_USUARIOS = "2026-12-19T00:00:00-06:00";

export interface CrecimientoAcumulado {
  totalActual: number;
  nuevosSemana: number;
  porcentajeTexto: string;
}

/**
 * Calcula el porcentaje de crecimiento tomando los nuevos de la semana
 * respecto al total acumulado antes de esta semana (o total actual).
 */
export function calcularCrecimientoAcumulado(
  totalActual: number,
  nuevosSemana: number,
): string {
  // Base sobre la que se calcula el crecimiento (los que ya estaban antes de la semana)
  const totalAnterior = totalActual - nuevosSemana;

  let porcentaje = 0;

  if (totalAnterior <= 0) {
    // Si no había usuarios previos y llegaron nuevos, el crecimiento es 100%
    porcentaje = nuevosSemana > 0 ? 100 : 0;
  } else {
    porcentaje = (nuevosSemana / totalAnterior) * 100;
  }

  // Nota: Si prefieres dividir estrictamente sobre el total actual, usa esta línea en su lugar:
  // porcentaje = totalActual > 0 ? (nuevosSemana / totalActual) * 100 : 0;

  const valorFormateado = porcentaje.toFixed(1).replace(".", ",");
  const signo = porcentaje > 0 ? "+" : "";

  return `${signo}${valorFormateado}%`;
}

/**
 * Consulta a Supabase el total acumulado y los nuevos de los últimos 7 días.
 */
export async function obtenerCrecimientoUsuarios(): Promise<CrecimientoAcumulado> {
  const ahora = new Date();
  const hace7Dias = new Date(ahora);
  hace7Dias.setDate(ahora.getDate() - 7);

  const [resTotal, resNuevos] = await Promise.all([
    // 1. Total acumulado de usuarios activos (incluye los 280 anteriores aunque tengan created_at null)
    supabase.from("usuarios").select("*", { count: "exact", head: true }),

    // 2. Solo los nuevos registrados en los últimos 7 días
    supabase
      .from("usuarios")
      .select("*", { count: "exact", head: true })
      .gte("created_at", hace7Dias.toISOString()),
  ]);

  if (resTotal.error) throw new Error(resTotal.error.message);
  if (resNuevos.error) throw new Error(resNuevos.error.message);

  const totalActual = resTotal.count ?? 1;
  const nuevosSemana = resNuevos.count ?? 1;

  return {
    totalActual,
    nuevosSemana,
    porcentajeTexto: calcularCrecimientoAcumulado(totalActual, nuevosSemana),
  };
}
export async function calcularCrecimientoGanancias(totalGanancias: number) {
  const ahora = new Date();
  const hace7Dias = new Date(ahora);
  hace7Dias.setDate(ahora.getDate() - 7);

  // Traemos solo la columna del monto (cambia "monto" por el nombre real en tu tabla)
  const { data: pagos, error } = await supabase
    .from("pagos")
    .select("monto")
    .eq("estado", "aprobado")
    .gte("created_at", hace7Dias.toISOString());

  if (error) throw new Error(error.message);

  // Sumamos el dinero de todos los pagos aprobados de los últimos 7 días
  const nuevasGanancias = (pagos ?? []).reduce(
    (acumulado, pago) => acumulado + Number(pago.monto || 0),
    0,
  );

  return calcularCrecimientoAcumulado(totalGanancias, nuevasGanancias);
}

export async function calcularCrecimientoSuscripciones(
  totalSuscripciones: number,
) {
  const ahora = new Date();
  const hace7Dias = new Date(ahora);
  hace7Dias.setDate(ahora.getDate() - 7);

  const { count, error } = await supabase
    .from("suscripciones") // <-- Cambia por el nombre real de tu tabla
    .select("*", { count: "exact", head: true })
    .eq("estado", "activa") // <-- Ajusta si tu columna es 'activo: true' o similar
    .gte("fecha_inicio", hace7Dias.toISOString());

  if (error) throw new Error(error.message);

  const nuevasSuscripciones = count ?? 1;

  return calcularCrecimientoAcumulado(totalSuscripciones, nuevasSuscripciones);
}
