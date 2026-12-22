import { useMemo, useState, useEffect } from "react";
import {
  getMetricasTotales,
  getDatosGrafica,
  getTablaPagos,
  ItemGrafica,
  PagoReal,
} from "../data/services";

// type Section =
//   | "Resumen"
//   | "Ingresos"
//   | "Suscripciones"
//   | "Pagos"
//   | "Usuarios"
//   | "Informes";

// const sections: Section[] = [
//   "Resumen",
//   "Ingresos",
//   "Suscripciones",
//   "Pagos",
//   "Usuarios",
//   "Informes",
// ];

type Section = "Pagos" | "Suscripciones" | "Usuarios";
type Period = "7D" | "1M" | "3M" | "1A";

// Interfaz para mapear los pagos reales de Supabase
// interface PagoReal {
//   id: number;
//   tipo_pago: string;
//   monto: number;
//   estado: string;
//   created_at: string;
//   suscripciones?: {
//     estado?: string;
//     usuarios?: {
//       nombre?: string;
//       telegram_id?: number;
//     };
//   };
// }

function App() {
  // 1. Estados de navegación y filtros
  const [section, setSection] = useState<Section>("Pagos");
  const [period, setPeriod] = useState<Period>("1A");

  // 2. Estados de datos de Supabase
  const [totales, setTotales] = useState({
    usuarios: 0,
    suscripciones: 0,
    ingresos: 0,
  });
  const [rawItems, setRawItems] = useState<ItemGrafica[]>([]);
  const [paymentsList, setPaymentsList] = useState<PagoReal[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // 3. Cargar métricas globales y la tabla de pagos al iniciar
  useEffect(() => {
    async function cargarDatosGenerales() {
      try {
        const [metricas, listaPagos] = await Promise.all([
          getMetricasTotales(),
          getTablaPagos(),
        ]);

        setTotales({
          usuarios: metricas.totalUsuarios,
          suscripciones: metricas.totalSuscripciones,
          ingresos: metricas.totalIngresos,
        });
        setPaymentsList(listaPagos);
      } catch (error) {
        console.error("Error cargando métricas iniciales:", error);
      }
    }

    cargarDatosGenerales();
  }, []);

  // 4. Cargar datos de la GRÁFICA cada vez que cambie la sección del menú
  useEffect(() => {
    async function cargarDatosGrafica() {
      setLoading(true);
      try {
        const datos = await getDatosGrafica(section);
        setRawItems(datos);
      } catch (error) {
        console.error(`Error cargando gráfica para ${section}:`, error);
      } finally {
        setLoading(false);
      }
    }

    cargarDatosGrafica();
  }, [section]);

  // 5. Agrupar datos según el período seleccionado (7D, 1M, 3M, 1A)
  const { labels, values, totalPeriodo } = useMemo(() => {
    const now = new Date();

    if (period === "1A") {
      const mesesLabels = [
        "Ene",
        "Feb",
        "Mar",
        "Abr",
        "May",
        "Jun",
        "Jul",
        "Ago",
        "Sep",
        "Oct",
        "Nov",
        "Dic",
      ];
      const mesesValores = new Array(12).fill(0);
      let suma = 0;

      rawItems.forEach((item) => {
        if (!item.fecha) return;
        const fecha = new Date(item.fecha);
        if (fecha.getFullYear() === now.getFullYear()) {
          const mesIndex = fecha.getMonth();
          if (mesIndex >= 0 && mesIndex < 12) {
            mesesValores[mesIndex] += item.valor;
            suma += item.valor;
          }
        }
      });

      return { labels: mesesLabels, values: mesesValores, totalPeriodo: suma };
    } else if (period === "3M") {
      const mesesNombres = [
        "Ene",
        "Feb",
        "Mar",
        "Abr",
        "May",
        "Jun",
        "Jul",
        "Ago",
        "Sep",
        "Oct",
        "Nov",
        "Dic",
      ];
      const labels3M: string[] = [];
      const values3M = [0, 0, 0];
      let suma = 0;

      for (let i = 2; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        labels3M.push(mesesNombres[d.getMonth()]);
      }

      const hace3Meses = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      hace3Meses.setHours(0, 0, 0, 0);

      rawItems.forEach((item) => {
        if (!item.fecha) return;
        const fecha = new Date(item.fecha);
        if (fecha >= hace3Meses) {
          const diffMeses =
            (now.getFullYear() - fecha.getFullYear()) * 12 +
            (now.getMonth() - fecha.getMonth());
          const idx = 2 - diffMeses;
          if (idx >= 0 && idx < 3) {
            values3M[idx] += item.valor;
            suma += item.valor;
          }
        }
      });

      return { labels: labels3M, values: values3M, totalPeriodo: suma };
    } else if (period === "1M") {
      const semanasLabels = ["Sem 1", "Sem 2", "Sem 3", "Sem 4"];
      const semanasValores = [0, 0, 0, 0];
      let suma = 0;
      const limite30Dias = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      rawItems.forEach((item) => {
        if (!item.fecha) return;
        const fecha = new Date(item.fecha);
        if (fecha >= limite30Dias) {
          const diffDias = Math.floor(
            (now.getTime() - fecha.getTime()) / (1000 * 3600 * 24),
          );
          const idx = Math.min(3, Math.max(0, 3 - Math.floor(diffDias / 7.5)));
          semanasValores[idx] += item.valor;
          suma += item.valor;
        }
      });

      return {
        labels: semanasLabels,
        values: semanasValores,
        totalPeriodo: suma,
      };
    } else {
      // 7D
      const diasLabels: string[] = [];
      const diasValores = new Array(7).fill(0);
      let suma = 0;

      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        diasLabels.push(d.toLocaleDateString("es-MX", { weekday: "short" }));
      }

      const limite7Dias = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      limite7Dias.setHours(0, 0, 0, 0);

      rawItems.forEach((item) => {
        if (!item.fecha) return;
        const fecha = new Date(item.fecha);
        if (fecha >= limite7Dias) {
          const diffMs = now.getTime() - fecha.getTime();
          const diffDias = Math.floor(diffMs / (1000 * 3600 * 24));
          const idx = 6 - diffDias;
          if (idx >= 0 && idx < 7) {
            diasValores[idx] += item.valor;
            suma += item.valor;
          }
        }
      });

      return { labels: diasLabels, values: diasValores, totalPeriodo: suma };
    }
  }, [period, rawItems]);

  // 6. Formateo dinámico del total del período (MXN vs Enteros)
  const totalPeriodoFormateado = useMemo(() => {
    if (section === "Pagos") {
      return new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
      }).format(totalPeriodo);
    }
    return `${totalPeriodo} ${section.toLowerCase()}`;
  }, [totalPeriodo, section]);

  // 7. Coordenadas SVG para la línea de la gráfica
  const points = useMemo(() => {
    if (!values || values.length === 0) return "0,220";
    const maxVal = Math.max(...values);

    if (maxVal === 0) {
      return values
        .map((_, index) => `${(index / (values.length - 1)) * 760},220`)
        .join(" ");
    }

    return values
      .map((val, index) => {
        const x = (index / (values.length - 1)) * 760;
        const y = 220 - (val / maxVal) * 200;
        return `${x},${y}`;
      })
      .join(" ");
  }, [values]);

  // 8. Escala del Eje Y (Precios en MXN o cantidades enteras)
  const yAxisScale = useMemo(() => {
    if (!values || values.length === 0) return ["0", "0", "0", "0", "0"];
    const maxVal = Math.max(...values);
    if (maxVal === 0) return ["0", "0", "0", "0", "0"];

    const step = maxVal / 4;
    const scale = [
      maxVal,
      maxVal - step,
      maxVal - step * 2,
      maxVal - step * 3,
      0,
    ];

    return scale.map((val) => {
      if (section === "Pagos") {
        return new Intl.NumberFormat("es-MX", {
          style: "currency",
          currency: "MXN",
          maximumFractionDigits: 0,
        }).format(val);
      }
      return Math.round(val).toString();
    });
  }, [values, section]);

  // Formateo global de ingresos totales para la tarjeta superior
  const ingresosGlobalesMXN = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(totales.ingresos);

  return (
    <div className="d-flex min-vh-100 bg-body-tertiary">
      {/* Menú Lateral */}
      <aside className="bg-white border-end p-3" style={{ width: "240px" }}>
        <h5 className="fw-bold mb-4 px-2">Panel de Control</h5>
        <nav className="nav flex-column gap-2">
          {(["Pagos", "Suscripciones", "Usuarios"] as const).map((item) => (
            <button
              key={item}
              className={`btn text-start ${
                section === item ? "btn-primary" : "btn-light"
              }`}
              onClick={() => setSection(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>

      {/* {menuOpen && (
        <button
          className="sidebar-backdrop border-0"
          onClick={() => setMenuOpen(false)}
          aria-label="Cerrar menú"
        />
      )} */}
      {/* Contenido Principal */}
      <main className="flex-grow-1 p-4">
        {/* Tarjetas de Métricas Superiores */}
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <small className="text-secondary">Ingresos Totales</small>
              <h3 className="fw-bold mb-0">{ingresosGlobalesMXN}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <small className="text-secondary">Total Suscripciones</small>
              <h3 className="fw-bold mb-0">{totales.suscripciones}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <small className="text-secondary">Usuarios Registrados</small>
              <h3 className="fw-bold mb-0">{totales.usuarios}</h3>
            </div>
          </div>
        </div>

        {/* Sección de la Gráfica */}
        <section className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
              <div>
                <small className="text-secondary">
                  {section} acumulados ({period})
                </small>
                <h2 className="h4 fw-bold mb-0">
                  {loading ? "Cargando..." : totalPeriodoFormateado}
                </h2>
              </div>

              {/* Botones de Período */}
              <div className="btn-group btn-group-sm" role="group">
                {(["7D", "1M", "3M", "1A"] as const).map((item) => (
                  <button
                    key={item}
                    className={`btn ${
                      period === item ? "btn-primary" : "btn-outline-primary"
                    }`}
                    onClick={() => setPeriod(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Contenedor Eje Y + SVG */}
            <div className="d-flex align-items-stretch gap-3">
              <div
                className="d-flex flex-column justify-content-between text-end text-secondary small pe-2"
                style={{ height: "240px", minWidth: "75px" }}
              >
                {yAxisScale.map((label, idx) => (
                  <span
                    key={idx}
                    className="lh-1"
                    style={{ fontSize: "0.75rem" }}
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="flex-grow-1">
                <div
                  className="chart-container"
                  style={{ position: "relative", height: "240px" }}
                >
                  <svg
                    viewBox="0 0 760 240"
                    preserveAspectRatio="none"
                    className="w-100 h-100"
                  >
                    {[20, 70, 120, 170, 220].map((y) => (
                      <line
                        key={y}
                        x1="0"
                        y1={y}
                        x2="760"
                        y2={y}
                        className="chart-grid"
                      />
                    ))}
                    <polyline points={points} className="chart-line" />
                  </svg>
                </div>

                {/* Eje X */}
                <div className="d-flex justify-content-between text-secondary chart-months mt-2">
                  {labels.map((label, idx) => (
                    <span key={idx}>{label}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tabla de Últimos Pagos */}
        <section className="card border-0 shadow-sm">
          <div className="card-body p-4">
            <h5 className="fw-bold mb-3">Historial de Pagos</h5>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Usuario</th>
                    <th>Tipo</th>
                    <th>Monto</th>
                    <th>Estado</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentsList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-center text-secondary py-4"
                      >
                        No hay pagos registrados.
                      </td>
                    </tr>
                  ) : (
                    paymentsList.map((pago) => (
                      <tr key={pago.id}>
                        <td>#{pago.id}</td>
                        <td>
                          {pago.suscripciones?.usuarios?.nombre ||
                            pago.suscripciones?.usuarios?.telegram_id ||
                            "Sin usuario"}
                        </td>
                        <td>{pago.tipo_pago}</td>
                        <td className="fw-semibold">
                          {new Intl.NumberFormat("es-MX", {
                            style: "currency",
                            currency: "MXN",
                          }).format(pago.monto)}
                        </td>
                        <td>
                          <span className="badge bg-success-subtle text-success">
                            {pago.estado}
                          </span>
                        </td>
                        <td className="text-secondary small">
                          {new Date(pago.created_at).toLocaleDateString(
                            "es-MX",
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
