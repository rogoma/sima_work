import React, { useState } from "react";
import { C } from "../styles/colors";
import { Input, Select } from "../components/FormFields";
import TablaRegistros from "../components/TablaRegistros";

const locNombreById = (localidades, id) =>
  localidades.find((l) => Number(l.id) === Number(id))?.nombre || id;

function descargarCSV(regs, localidades) {
  const headers = ["ID", "Localidad", "Titular", "CI", "Celular", "Manzana", "Lote", "Tipo", "Estado", "Fecha Ejec."];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = regs.map((r) => [
    r.id,
    locNombreById(localidades, r.localidad_id),
    r.titular, r.ci, r.celular || "",
    r.manzana || "", r.lote || "",
    r.tipo, r.estado,
    r.fecha_ejec ? r.fecha_ejec.split("T")[0] : "",
  ].map(esc).join(","));
  const csv = "﻿" + [headers.map(esc).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `registros_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function VistaRegistros({ registros, usuario, onReabrir, localidades, modalidades, setVista }) {
  const rolId = usuario.rol_id;

  // Grupos de comportamiento:
  // [1, 3, 5] → Localidad select con TODAS las localidades
  // [2, 4, 7] → Localidad restringida a las asignadas (select si >1, readonly si =1)
  const localesRestringidas = [2, 4, 7].includes(rolId)
    ? localidades.filter((l) => (usuario.localidades || []).map(Number).includes(Number(l.id)))
    : [];

  const locInicialId = [2, 4, 7].includes(rolId) && localesRestringidas.length === 1
    ? String(localesRestringidas[0].id)
    : "";

  const [filtros, setFiltros] = useState({
    localidad: locInicialId,
    estado: "", busqueda: "", fecha_desde: "", fecha_hasta: "",
  });
  const [fechaAplicada, setFechaAplicada] = useState({ desde: "", hasta: "" });

  const setF = (k, v) => setFiltros((f) => {
    const next = { ...f, [k]: v };
    if (k === "fecha_desde" && next.fecha_hasta && v > next.fecha_hasta) next.fecha_hasta = v;
    if (k === "fecha_hasta" && next.fecha_desde && v < next.fecha_desde) next.fecha_desde = v;
    return next;
  });

  const buscarPorFecha = () => setFechaAplicada({ desde: filtros.fecha_desde, hasta: filtros.fecha_hasta });

  const limpiarFiltros = () => {
    setFiltros({ localidad: locInicialId, estado: "", busqueda: "", fecha_desde: "", fecha_hasta: "" });
    setFechaAplicada({ desde: "", hasta: "" });
  };

  let regs = registros.filter((r) => {
    if (filtros.localidad && String(r.localidad_id) !== String(filtros.localidad)) return false;
    if (filtros.estado && r.estado !== filtros.estado) return false;
    if (fechaAplicada.desde || fechaAplicada.hasta) {
      const fe = r.fecha_ejec ? r.fecha_ejec.split("T")[0] : "";
      if (fechaAplicada.desde && fe < fechaAplicada.desde) return false;
      if (fechaAplicada.hasta && fe > fechaAplicada.hasta) return false;
    }
    if (filtros.busqueda) {
      const b = filtros.busqueda.toLowerCase();
      if (
        !String(r.titular ?? "").toLowerCase().includes(b) &&
        !String(r.ci ?? "").includes(b) &&
        !String(r.id ?? "").includes(b)
      ) return false;
    }
    return true;
  }).sort((a, b) => (a.titular || "").localeCompare(b.titular || "", "es", { sensitivity: "base" }));

  const mostrarFiltroLocalidadTodas  = [1, 3, 5].includes(rolId);
  const mostrarFiltroLocalidadPropia = [2, 4, 7].includes(rolId);

  return (
    <div>
      <div style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: C.texto, margin: 0, letterSpacing: "-0.03em" }}>📋 Listado de Registros</h1>
          <p style={{ color: C.rojo, marginTop: 4, fontSize: 13 }}>
            {regs.length} registro{regs.length !== 1 ? "s" : ""} encontrado{regs.length !== 1 ? "s" : ""}
          </p>
        </div>
        {setVista && (
          <button onClick={() => setVista("dashboard")} style={{ padding: "8px 18px", background: C.rojo, border: "none", borderRadius: 10, cursor: "pointer", fontSize: 13, color: C.blanco, fontWeight: 700 }}>
            Volver al Dashboard
          </button>
        )}
      </div>

      <div style={{ background: C.blanco, borderRadius: 14, padding: "16px 20px", border: `1px solid ${C.grisMedio}`, marginBottom: 20, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>

        {/* Buscar — angosto para todos los roles */}
        <div style={{ flex: 1, minWidth: 150 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Buscar</label>
          <Input placeholder="Nombre, CI o ID..." value={filtros.busqueda} onChange={(e) => setF("busqueda", e.target.value)} />
        </div>

        {/* Localidad — todas (roles 1, 3, 5) */}
        {mostrarFiltroLocalidadTodas && (
          <div style={{ flex: 1, minWidth: 150 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Localidad</label>
            <Select value={filtros.localidad} onChange={(e) => setF("localidad", e.target.value)}>
              <option value="">Todas</option>
              {localidades.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
            </Select>
          </div>
        )}

        {/* Localidad — restringida (roles 2, 4, 7) */}
        {mostrarFiltroLocalidadPropia && (
          <div style={{ flex: 1, minWidth: 150 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Localidad</label>
            {localesRestringidas.length === 1 ? (
              <Input value={localesRestringidas[0].nombre} readOnly style={{ background: C.gris, cursor: "default" }} />
            ) : (
              <Select value={filtros.localidad} onChange={(e) => setF("localidad", e.target.value)}>
                <option value="">Todas mis localidades</option>
                {localesRestringidas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </Select>
            )}
          </div>
        )}

        <div style={{ flex: 1, minWidth: 120 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Estado</label>
          <Select value={filtros.estado} onChange={(e) => setF("estado", e.target.value)}>
            <option value=""></option>
            <option value="pendiente">⏳ Pendiente</option>
            <option value="validado">✅ Validado</option>
            <option value="rechazado">❌ Rechazado</option>
            <option value="completar carga">📝 Completar Carga</option>
          </Select>
        </div>

        <div style={{ flex: 1, minWidth: 140 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Fecha Ejec. Desde</label>
          <Input type="date" value={filtros.fecha_desde} max={filtros.fecha_hasta || undefined} onChange={(e) => setF("fecha_desde", e.target.value)} />
        </div>
        <div style={{ flex: 1, minWidth: 140 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.grisTexto, display: "block", marginBottom: 5 }}>Fecha Ejec. Hasta</label>
          <Input type="date" value={filtros.fecha_hasta} min={filtros.fecha_desde || undefined} onChange={(e) => setF("fecha_hasta", e.target.value)} />
        </div>

        <button onClick={buscarPorFecha} style={{ padding: "10px 20px", background: C.azul, color: C.blanco, border: "none", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
          Buscar
        </button>

        <button onClick={limpiarFiltros} style={{ padding: "10px 18px", background: C.gris, border: `1px solid ${C.grisMedio}`, borderRadius: 10, cursor: "pointer", fontSize: 13, color: C.grisTexto, fontWeight: 600 }}>
          Limpiar
        </button>

        <button onClick={() => descargarCSV(regs, localidades)} style={{ padding: "10px 18px", background: "#DC2626", color: C.blanco, border: "none", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
          Descargar Listado
        </button>
      </div>

      <div style={{ background: C.blanco, borderRadius: 14, border: `1px solid ${C.grisMedio}`, overflow: "hidden" }}>
        <TablaRegistros
          registros={regs}
          usuario={usuario}
          onReabrir={onReabrir}
          localidades={localidades}
        />
      </div>
    </div>
  );
}
