import { useMemo, useState } from "react";
export interface DatoGrafica {
  created_at: string;
  valor: number;
  // Si se indica, el dato dura de created_at a fin y cuenta en todo ese lapso
  fin?: string;
}

// Una fecha sin hora ("2026-12-21") se lee como hora local, no como UTC
const aFecha = (texto: string) =>
  new Date(texto.length === 10 ? `${texto}T00:00:00` : texto);

type Period = "7D" | "1M" | "3M" | "1A" | "Todo";

const periods: Period[] = ["7D", "1M", "3M", "1A", "Todo"];

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIA_MS = 24 * 60 * 60 * 1000;

interface GraficaProps {
  datos: DatoGrafica[];
  titulo: string;
  formato: "moneda" | "numero";
  color?: string;
}

// Ejemplo: 07/Dic
const fechaCorta = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")}/${MESES[d.getMonth()]}`;

// Agrupa los datos según el período y devuelve etiquetas, valores y total
function agruparDatos(datos: DatoGrafica[], period: Period) {
  const now = new Date();
  let labels: string[];
  const haceDias = (n: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  // Días de calendario entre una fecha y hoy
  const diasAtras = (f: Date) =>
    Math.round(
      (haceDias(0).getTime() -
        new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime()) /
        DIA_MS,
    );
  // Devuelve la posición en el eje X de una fecha, o -1 si queda fuera
  let getIndex: (fecha: Date) => number;

  if (period === "Todo") {
    // Meses transcurridos desde una fecha hasta hoy
    const mesesAtras = (f: Date) =>
      (now.getFullYear() - f.getFullYear()) * 12 +
      now.getMonth() -
      f.getMonth();
    // Mínimo 2 puntos para poder dibujar la línea
    const antiguedad = datos.reduce(
      (max, d) =>
        d.created_at ? Math.max(max, mesesAtras(aFecha(d.created_at))) : max,
      1,
    );

    if (antiguedad < 12) {
      labels = Array.from(
        { length: antiguedad + 1 },
        (_, i) =>
          MESES[
            new Date(
              now.getFullYear(),
              now.getMonth() - antiguedad + i,
              1,
            ).getMonth()
          ],
      );
      getIndex = (fecha) => antiguedad - mesesAtras(fecha);
    } else {
      // Con más de un año de historia se agrupa por año
      const primero = new Date(
        now.getFullYear(),
        now.getMonth() - antiguedad,
        1,
      ).getFullYear();
      labels = Array.from({ length: now.getFullYear() - primero + 1 }, (_, i) =>
        String(primero + i),
      );
      getIndex = (fecha) => fecha.getFullYear() - primero;
    }
  } else if (period === "1A") {
    labels = MESES;
    getIndex = (fecha) =>
      fecha.getFullYear() === now.getFullYear() ? fecha.getMonth() : -1;
  } else if (period === "3M") {
    labels = [2, 1, 0].map(
      (i) =>
        MESES[new Date(now.getFullYear(), now.getMonth() - i, 1).getMonth()],
    );
    getIndex = (fecha) =>
      2 -
      ((now.getFullYear() - fecha.getFullYear()) * 12 +
        (now.getMonth() - fecha.getMonth()));
  } else if (period === "1M") {
    // Cada semana empieza hace estos días; la última termina hoy
    const inicios = [29, 22, 14, 7];
    labels = inicios.map((dias, i) => {
      const fin = i < 3 ? inicios[i + 1] + 1 : 0;
      return `${fechaCorta(haceDias(dias))} al\n${fechaCorta(haceDias(fin))}`;
    });
    getIndex = (fecha) => {
      const dias = diasAtras(fecha);
      if (dias < 0 || dias > 29) return -1;
      return inicios.filter((inicio) => dias <= inicio).length - 1;
    };
  } else {
    labels = [6, 5, 4, 3, 2, 1, 0].map((i) => {
      const d = haceDias(i);
      const dia = d.toLocaleDateString("es-MX", { weekday: "short" });
      return `${dia}\n${fechaCorta(d)}`;
    });
    getIndex = (fecha) => {
      const dias = diasAtras(fecha);
      return dias >= 0 && dias <= 6 ? 6 - dias : -1;
    };
  }

  const values: number[] = new Array(labels.length).fill(0);
  let total = 0;

  datos.forEach((dato) => {
    if (!dato.created_at) return;
    const inicio = aFecha(dato.created_at);
    const fechas = [inicio];

    if (dato.fin) {
      // Recorre día por día la duración, sin pasar de hoy
      const hasta = Math.min(aFecha(dato.fin).getTime(), now.getTime());
      if (inicio.getTime() > hasta) return;
      for (let t = inicio.getTime() + DIA_MS; t < hasta; t += DIA_MS) {
        fechas.push(new Date(t));
      }
      fechas.push(new Date(hasta));
    }

    // Set: cada dato cuenta una sola vez en cada punto de la gráfica
    const indices = new Set(
      fechas.map(getIndex).filter((i) => i >= 0 && i < values.length),
    );
    const monto = Number(dato.valor) || 0;
    indices.forEach((i) => (values[i] += monto));
    // En el total, cada dato se suma una sola vez
    if (indices.size > 0) total += monto;
  });

  return { labels, values, total };
}

const formatoEje = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

export function GraficaIngresos({
  datos,
  titulo,
  formato,
  color,
}: GraficaProps) {
  const [period, setPeriod] = useState<Period>("1A");

  const { labels, values, total } = useMemo(
    () => agruparDatos(datos, period),
    [datos, period],
  );

  const maxVal = Math.max(...values);
  // En conteos, el tope es múltiplo de 4 para que el eje muestre enteros
  const tope = formato === "numero" ? Math.ceil(maxVal / 4) * 4 : maxVal;

  // y = 220 es el 0, y = 20 es el valor máximo
  const points = values
    .map((val, index) => {
      const x = (index / (values.length - 1)) * 760;
      const y = tope === 0 ? 220 : 220 - (val / tope) * 200;
      return `${x},${y}`;
    })
    .join(" ");

  // 5 marcas alineadas con las líneas del SVG, de arriba hacia abajo
  const yAxisScale = [1, 0.75, 0.5, 0.25, 0].map((f) =>
    formato === "numero" ? String(tope * f) : formatoEje.format(tope * f),
  );

  return (
    <section className="card border-0 shadow-sm mb-4">
      <div className="card-body p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <small className="text-secondary">
              {titulo} ({period})
            </small>
            <h2 className="h4 fw-bold mb-0">
              {formato === "moneda" ? `$${total.toFixed(2)} MXN.` : total}
            </h2>
          </div>

          <div className="btn-group btn-group-sm" role="group">
            {periods.map((item) => (
              <button
                key={item}
                className={`btn ${period === item ? "btn-primary" : "btn-outline-primary"}`}
                onClick={() => setPeriod(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Eje Y + SVG */}
        <div className="d-flex align-items-stretch gap-3">
          <div
            className="d-flex flex-column justify-content-between text-end text-secondary small pe-2"
            style={{ height: "240px", minWidth: "65px" }}
          >
            {yAxisScale.map((label, idx) => (
              <span key={idx} className="lh-1" style={{ fontSize: "0.75rem" }}>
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
                <polyline
                  points={points}
                  className="chart-line"
                  style={{ stroke: color }}
                />
              </svg>
            </div>

            {/* Eje X */}
            <div className="d-flex justify-content-between text-secondary chart-months mt-2">
              {labels.map((label, idx) => (
                <span
                  key={idx}
                  className="text-center"
                  style={{ whiteSpace: "pre-line", fontSize: "0.75rem" }}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
