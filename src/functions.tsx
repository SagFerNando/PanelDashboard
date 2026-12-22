// Calcular el porcentaje de crecimiento
export const calcularCrecimiento = (
  actual: number,
  anterior: number,
): number | null => {
  if (anterior === 0) {
    return actual === 0 ? 0 : null;
  }

  return ((actual - anterior) / anterior) * 100;
};

// Obtener el color de acuerdo con el crecimiento
export const obtenerColorCrecimiento = (crecimiento: number | null): string => {
  if (crecimiento === null) return "badge-sin-datos";

  if (crecimiento > 0) return "badge-positivo";

  if (crecimiento < 0) return "badge-negativo";

  return "badge-neutral";
};

// Dar formato al porcentaje
export const formatearCrecimiento = (crecimiento: number | null): string => {
  if (crecimiento === null) return "Nuevo";

  const signo = crecimiento > 0 ? "+" : "";

  return `${signo}${crecimiento.toFixed(1).replace(".", ",")}%`;
};
