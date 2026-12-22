import { useMemo, useState, useEffect } from "react";
import {
  getTotalUsuariosCount,
  getPagosConRelaciones,
  getTotalIngresos,
  getPagosParaGrafica,
  PagoGrafica,
  getTotalSuscripcionesActivas,
  getSuscripcionesParaGrafica,
  getUsuariosParaGrafica,
  getSuscripcionesExpiradas,
} from "../data/services";

import { MetricsSection } from "./metrics";
import { GraficaIngresos } from "./components/GraficaIngresos";

type Section =
  | "Resumen"
  | "Datos Globales y Promociones"
  | "Suscripciones"
  | "Pagos"
  | "Usuarios"
  | "Interacciones/Inconclusas"
  | "Informes";

const sections: Section[] = [
  "Resumen",
  "Datos Globales y Promociones",
  "Suscripciones",
  "Pagos",
  "Usuarios",
  "Interacciones/Inconclusas",
  "Informes",
];

// Interfaz para mapear los pagos reales de Supabase
interface PagoReal {
  id: number;
  tipo_pago: string;
  monto: number;
  estado: string;
  created_at: string;
  suscripciones?: {
    estado?: string;
    usuarios?: {
      nombre?: string;
      telegram_id?: number;
    };
  };
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState<Section>("Resumen");

  // Estados para guardar los datos recibidos de Supabase
  const [totalUsuarios, setTotalUsuarios] = useState<number>(0);
  const [totalIngresos, setTotalIngresos] = useState<number>(0.0);
  const [paymentsList, setPaymentsList] = useState<PagoReal[]>([]);
  const [loading, setLoading] = useState(true);
  const [suscripciones, setsuscripciones] = useState<number>(0.0);
  const [rawSuscripciones, setRawSuscripciones] = useState<
    { fecha_inicio: string; fecha_vencimiento: string }[]
  >([]);
  const [rawUsuarios, setRawUsuarios] = useState<
    { created_at: string | null }[]
  >([]);
  const [rawExpiradas, setRawExpiradas] = useState<{ fecha_inicio: string }[]>(
    [],
  );

  const [rawPagos, setRawPagos] = useState<PagoGrafica[]>([]);
  var pagoscomp = 0;

  useEffect(() => {
    async function initSupabaseData() {
      try {
        // 1. Obtener conteo de usuarios y validar conexión
        const countUsuarios = await getTotalUsuariosCount();
        setTotalUsuarios(countUsuarios);

        const ingresos = await getTotalIngresos();

        setTotalIngresos(ingresos);

        // 2. Traer los pagos asociando las tablas
        const dataPagos = await getPagosConRelaciones();
        setPaymentsList(dataPagos as unknown as PagoReal[]);
        pagoscomp = dataPagos.length;
        const suscription = await getTotalSuscripcionesActivas();
        setsuscripciones(suscription);

        //obtener los datos de las suscripciones para la grafica de suscripciones
        getSuscripcionesParaGrafica() // 1. pide los datos a Supabase
          .then((datos) => {
            console.log("Suscripciones recibidas:", datos);
            setRawSuscripciones(datos); // 2. los guarda en el estado
          });
        //obtener usuarios para grafica
        getUsuariosParaGrafica()
          .then(setRawUsuarios)
          .catch((err) => console.error("Error al cargar usuarios:", err));

        //obtener datos de suscripciones inconclusas
        getSuscripcionesExpiradas()
          .then(setRawExpiradas)
          .catch((err) => console.error("Error al cargar expiradas:", err));

        try {
          const pagosGrafica = await getPagosParaGrafica();
          setRawPagos(pagosGrafica);
        } catch (err) {
          console.error("Error al cargar gráfica:", err);
        }
      } catch (err: any) {
        console.error("Error al consultar Supabase:", err);
        // Imprime err.message o el objeto serializado si viene de Supabase
        alert(
          "Error de conexión con Supabase: " +
            (err.message || JSON.stringify(err)),
        );
      } finally {
        setLoading(false);
      }
    }

    initSupabaseData();
  }, []);
  const sinFecha = rawUsuarios.filter((u) => !u.created_at).length;

  const selectSection = (item: Section) => {
    setSection(item);
    setMenuOpen(false);
  };

  return (
    <div className="min-vh-100 bg-body-tertiary">
      <button
        className={`btn btn-primary menu-toggle shadow ${menuOpen ? "open" : ""}`}
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
      >
        {menuOpen ? "×" : "☰"}
      </button>

      <aside
        className={`sidebar bg-white border-end ${menuOpen ? "show" : ""}`}
      >
        <div className="p-4 border-bottom">
          <h4 className="mb-1 text-primary fw-bold">Telegram</h4>
          <small className="text-secondary">Panel de datos</small>
        </div>
        <nav className="nav nav-pills flex-column gap-2 p-3">
          {sections.map((item) => (
            <button
              key={item}
              className={`nav-link text-start ${section === item ? "active" : "text-secondary"}`}
              onClick={() => selectSection(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="mt-auto p-3 border-top">
          <div className="small fw-semibold">Sag Nando</div>
          <div className="small text-secondary">Administradora</div>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="sidebar-backdrop border-0"
          onClick={() => setMenuOpen(false)}
          aria-label="Cerrar menú"
        />
      )}

      <main className="container py-5">
        <header className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4 ps-5">
          <div>
            <div className="text-primary small fw-bold text-uppercase">
              Panel de control
            </div>
            <h1 className="h2 fw-bold mb-1">{section}</h1>
            <p className="text-secondary mb-0">
              Consulta el crecimiento de tu negocio.
            </p>
          </div>
          <button className="btn btn-outline-primary btn-sm">
            Exportar informe
          </button>
        </header>

        <MetricsSection
          totalIngresos={totalIngresos}
          suscripciones={suscripciones}
          totalUsuarios={totalUsuarios}
        />

        {/* SECCION DE LA GRAFICA */}
        <GraficaIngresos
          {...(section === "Interacciones/Inconclusas"
            ? {
                titulo: "Suscripciones no concretadas",
                formato: "numero" as const,
                color: "#dd868f", // .badge-vencida
                datos: rawExpiradas.map((s) => ({
                  created_at: s.fecha_inicio, // sin "fin": solo cuenta una vez
                  valor: 1,
                })),
              }
            : section === "Usuarios"
              ? {
                  titulo: `Usuarios nuevos (${sinFecha} sin fecha, no incluidos)`,
                  formato: "numero" as const,
                  datos: rawUsuarios.flatMap((u) =>
                    u.created_at
                      ? [{ created_at: u.created_at, valor: 1 }]
                      : [],
                  ),
                }
              : section === "Suscripciones"
                ? {
                    titulo: "Suscripciones activas",
                    formato: "numero" as const,
                    datos: rawSuscripciones.map((s) => ({
                      created_at: s.fecha_inicio,
                      fin: s.fecha_vencimiento,
                      valor: 1,
                    })),
                  }
                : section === "Pagos"
                  ? {
                      titulo: "Pagos aprobados",
                      formato: "numero" as const,
                      datos: rawPagos.map((p) => ({
                        created_at: p.created_at,
                        valor: 1, // cuenta pagos, no dinero
                      })),
                    }
                  : {
                      titulo: "Ingresos acumulados",
                      formato: "moneda" as const,
                      datos: rawPagos.map((p) => ({
                        created_at: p.created_at,
                        valor: Number(p.monto),
                      })),
                    })}
        />

        {/* TERMINA SECCION DE LA GRAFICA */}

        <section className="card border-0 shadow-sm">
          <div className="card-header --color-warming-bg p-4">
            <h2 className="h5 fw-bold mb-1">Últimos pagos</h2>
            <p className="small text-secondary mb-0">
              Detalle de las transacciones recientes.
            </p>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  {["Usuario", "Plan", "Fecha", "Importe", "Estado"].map(
                    (heading) => (
                      <th
                        className="px-4 py-3 small text-secondary"
                        key={heading}
                      >
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-4 text-secondary">
                      Cargando registros desde Supabase...
                    </td>
                  </tr>
                ) : paymentsList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-4 text-secondary">
                      No se encontraron registros de pagos.
                    </td>
                  </tr>
                ) : (
                  paymentsList.map((pago) => {
                    const usuarioNombre =
                      pago.suscripciones?.usuarios?.nombre ||
                      pago.suscripciones?.usuarios?.telegram_id ||
                      "Usuario sin nombre";
                    const planNombre = pago.tipo_pago || "Verificado";
                    const fechaFormateada = new Date(
                      pago.created_at,
                    ).toLocaleDateString();

                    return (
                      <tr key={pago.id}>
                        <td className="px-4 fw-semibold">{usuarioNombre}</td>
                        <td>{planNombre}</td>
                        <td className="text-secondary">{fechaFormateada}</td>
                        <td className="fw-semibold">
                          ${pago.monto.toFixed(2)} MXN.
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              pago.suscripciones?.estado?.toLowerCase() ===
                              "vencida"
                                ? "badge-vencida"
                                : pago.suscripciones?.estado?.toLowerCase() ===
                                    "pendiente"
                                  ? "badge-pendiente"
                                  : pago.suscripciones?.estado?.toLowerCase() ===
                                      "activa"
                                    ? "badge-activa"
                                    : "badge-secondary"
                            }`}
                          >
                            {pago.suscripciones?.estado}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <p className="text-center text-secondary small mt-4">
          Datos de traidos de Supabase.
        </p>
      </main>
    </div>
  );
}

export default App;
