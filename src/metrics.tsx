import React, { useEffect, useState } from "react";
import "./index.css";
// Ajusta la ruta según dónde hayas guardado usuariosStats.ts
import {
  obtenerCrecimientoUsuarios,
  CrecimientoAcumulado,
  calcularCrecimientoGanancias,
  calcularCrecimientoSuscripciones,
} from "../data/metricas";

interface MetricsSectionProps {
  totalIngresos: number;
  suscripciones: number;
  totalUsuarios: number;
}

export function MetricsSection({
  totalIngresos,
  suscripciones,
  totalUsuarios,
}: MetricsSectionProps) {
  const [userStats, setUserStats] = useState<CrecimientoAcumulado>({
    totalActual: 0,
    nuevosSemana: 0,
    porcentajeTexto: "0,0%",
  });

  const [loadingUsuarios, setLoadingUsuarios] = useState(true);
  const [ingresosPorcentaje, setIngresosPorcentaje] = useState("0,0%");
  const [suscripcionesPorcentaje, setSuscripcionesPorcentaje] =
    useState("0,0%");

  useEffect(() => {
    async function cargarUsuarios() {
      try {
        const data = await obtenerCrecimientoUsuarios();
        setUserStats(data);

        const porcentaje = await calcularCrecimientoGanancias(totalIngresos);
        setIngresosPorcentaje(porcentaje);

        const porcentajeSuscripciones =
          await calcularCrecimientoSuscripciones(suscripciones);
        setSuscripcionesPorcentaje(porcentajeSuscripciones);
      } catch (error) {
        console.error("Error al cargar estadísticas de usuarios:", error);
      } finally {
        setLoadingUsuarios(false);
      }
    }

    cargarUsuarios();
  }, [totalIngresos, suscripciones]);

  const metrics = [
    [
      "Ingresos totales",
      `$${totalIngresos.toFixed(2)} MXN.`,
      ingresosPorcentaje,
    ],
    [
      "Numero de Suscripciones Activas",
      `${suscripciones}`,
      suscripcionesPorcentaje,
    ],
    ["Usuarios Activos", `${totalUsuarios}`, userStats.porcentajeTexto],
    ["Promociones Activas", "1", "-7,1% views"],
  ];

  return (
    <section className="row g-3 mb-4">
      {metrics.map(([label, value, change]) => {
        // Si empieza con '-' es negativo; de lo contrario (0% o '+') es positivo
        const esNegativo = change.trim().startsWith("-");
        const badgeClass = esNegativo ? "badge-vencida" : "badge-activa";

        return (
          <div className="col-12 col-sm-6 col-xl-3" key={label}>
            <article className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="text-secondary small">{label}</div>
                <div className="h4 fw-bold my-2">{value}</div>
                <span className={`badge ${badgeClass}`}>{change}</span>
                <small className="text-secondary ms-2">este período</small>
              </div>
            </article>
          </div>
        );
      })}
    </section>
  );
}
