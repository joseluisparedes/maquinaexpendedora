import React, { useState, useMemo } from 'react'
import {
  Search,
  Filter,
  Download,
  PlusCircle,
  Eye,
  Ban,
  ArrowUpRight,
  ArrowDownRight,
  ShoppingBag,
  TrendingUp,
  Edit2,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
} from 'lucide-react'
import type { CicloMaquina, Movimiento, Participante } from '../types'
import { formatearMoneda } from '../utils/calculations'

interface MovimientosViewProps {
  movimientos: Movimiento[]
  participantes: Participante[]
  cicloActivo?: CicloMaquina | null
  onNuevoMovimiento: () => void
  onVerDetalle: (mov: Movimiento) => void
  onEditar: (mov: Movimiento) => void
  onAnular: (mov: Movimiento) => void
}

export const MovimientosView: React.FC<MovimientosViewProps> = ({
  movimientos,
  participantes,
  cicloActivo,
  onNuevoMovimiento,
  onVerDetalle,
  onEditar,
  onAnular,
}) => {
  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'GANAR' | 'COMPRAR'>('TODOS')
  const [filtroEstado, setFiltroEstado] = useState<'TODOS' | 'REGISTRADO' | 'ANULADO'>('REGISTRADO')
  const [filtroParticipante, setFiltroParticipante] = useState<string>('TODOS')
  const [ordenFecha, setOrdenFecha] = useState<'desc' | 'asc'>('desc')

  const participantesMap = useMemo(() => {
    const map = new Map<string, Participante>()
    participantes.forEach((p) => map.set(p.id, p))
    return map
  }, [participantes])

  // Filtrado reactivo
  const movimientosFiltrados = useMemo(() => {
    return movimientos.filter((m) => {
      const query = busqueda.toLowerCase().trim()
      const matchBusqueda =
        !query ||
        m.codigo.toLowerCase().includes(query) ||
        m.descripcion.toLowerCase().includes(query) ||
        (m.proveedor && m.proveedor.toLowerCase().includes(query))

      const matchTipo = filtroTipo === 'TODOS' || m.tipo === filtroTipo
      const matchEstado = filtroEstado === 'TODOS' || m.estado === filtroEstado

      const matchParticipante =
        filtroParticipante === 'TODOS' ||
        m.registrado_por === filtroParticipante ||
        (m.reparto && m.reparto.some((r) => r.participante_id === filtroParticipante)) ||
        m.quien_aporto_adicional === filtroParticipante

      return matchBusqueda && matchTipo && matchEstado && matchParticipante
    }).sort((a, b) => {
      const cmp = a.fecha.localeCompare(b.fecha)
      if (cmp !== 0) return ordenFecha === 'desc' ? -cmp : cmp
      return ordenFecha === 'desc'
        ? b.creado_el.localeCompare(a.creado_el)
        : a.creado_el.localeCompare(b.creado_el)
    })
  }, [movimientos, busqueda, filtroTipo, filtroEstado, filtroParticipante, ordenFecha])

  // Agrupar movimientos de sobrante (SOB-...) dentro de su compra padre (MOV-...) cuando ambos están visibles
  const { movimientosAgrupados, sobrantePorCompraId } = useMemo(() => {
    const idsVisibles = new Set(movimientosFiltrados.map((m) => m.id))
    const mapaSobrantes = new Map<string, Movimiento>()
    const idsSobrantesAgrupados = new Set<string>()

    for (const m of movimientosFiltrados) {
      if (m.tipo === 'COMPRAR' && m.movimiento_sobrante_repartido_id) {
        const sob = movimientosFiltrados.find((x) => x.id === m.movimiento_sobrante_repartido_id)
        if (sob) {
          mapaSobrantes.set(m.id, sob)
          idsSobrantesAgrupados.add(sob.id)
        }
      }
    }

    // Fallback por origen_movimiento_id si el padre no tenía movimiento_sobrante_repartido_id
    for (const m of movimientosFiltrados) {
      if (
        m.tipo === 'GANAR' &&
        m.origen_ganancia === 'SOBRANTE_COMPRA' &&
        m.origen_movimiento_id &&
        idsVisibles.has(m.origen_movimiento_id) &&
        !mapaSobrantes.has(m.origen_movimiento_id)
      ) {
        mapaSobrantes.set(m.origen_movimiento_id, m)
        idsSobrantesAgrupados.add(m.id)
      }
    }

    return {
      movimientosAgrupados: movimientosFiltrados.filter((m) => !idsSobrantesAgrupados.has(m.id)),
      sobrantePorCompraId: mapaSobrantes,
    }
  }, [movimientosFiltrados])

  // Exportar a CSV (Excel compatible)
  const exportarCSV = () => {
    const headers = [
      'Código',
      'Fecha',
      'Tipo',
      'Descripción',
      'Estado',
      'Registrado Por',
      'Monto Ganado (S/)',
      'Monto Asignado (S/)',
      'Monto Adicional (S/)',
      'Monto Sobrante (S/)',
      'Total Gastado (S/)',
      'Destino Sobrante',
      'Proveedor',
      'Motivo Anulación',
    ]

    const rows = movimientosFiltrados.map((m) => {
      const regPor = participantesMap.get(m.registrado_por)?.nombre || m.registrado_por
      return [
        `"${m.codigo}"`,
        `"${m.fecha}"`,
        `"${m.tipo}"`,
        `"${m.descripcion.replace(/"/g, '""')}"`,
        `"${m.estado}"`,
        `"${regPor}"`,
        m.monto_ganado ?? '',
        m.monto_asignado ?? '',
        m.monto_adicional ?? '',
        m.monto_sobrante ?? '',
        m.total_gastado ?? '',
        `"${m.destino_sobrante ?? ''}"`,
        `"${(m.proveedor ?? '').replace(/"/g, '""')}"`,
        `"${(m.motivo_anulacion ?? '').replace(/"/g, '""')}"`,
      ].join(';')
    })

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `movimientos_vending_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-4">
      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por descripción, código o proveedor..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <button
              onClick={exportarCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              title="Descargar libro de movimientos en CSV/Excel"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>

            <button
              onClick={onNuevoMovimiento}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition-transform active:scale-95 cursor-pointer ${
                cicloActivo?.tipo === 'ABASTECIMIENTO'
                  ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-200'
                  : cicloActivo?.tipo === 'GANANCIA'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
              }`}
            >
              {cicloActivo?.tipo === 'ABASTECIMIENTO' ? (
                <>
                  <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
                  <span>Registrar Compra</span>
                </>
              ) : cicloActivo?.tipo === 'GANANCIA' ? (
                <>
                  <TrendingUp className="w-4 h-4 stroke-[2.5]" />
                  <span>Registrar Ganancia</span>
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  <span>Registrar Movimiento</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filtros rápidos en pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1 text-slate-500 font-semibold mr-1">
            <Filter className="w-3.5 h-3.5" />
            Filtros:
          </div>

          <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
            {(['TODOS', 'GANAR', 'COMPRAR'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFiltroTipo(t)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                  filtroTipo === t
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'TODOS' ? 'Todos los tipos' : t}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
            {(['TODOS', 'REGISTRADO', 'ANULADO'] as const).map((e) => (
              <button
                key={e}
                onClick={() => setFiltroEstado(e)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                  filtroEstado === e
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {e === 'TODOS' ? 'Todos estados' : e === 'REGISTRADO' ? 'Activos' : 'Anulados'}
              </button>
            ))}
          </div>

          <select
            value={filtroParticipante}
            onChange={(e) => setFiltroParticipante(e.target.value)}
            className="bg-slate-100 border-none rounded-lg px-2.5 py-1 text-slate-700 font-medium text-xs focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="TODOS">Todos los participantes</option>
            {participantes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} ({p.rol})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOrdenFecha(ordenFecha === 'desc' ? 'asc' : 'desc')}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold transition-colors cursor-pointer ml-auto"
            title="Alternar orden por fecha de movimientos"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span>{ordenFecha === 'desc' ? 'Fecha: Más recientes' : 'Fecha: Más antiguos'}</span>
          </button>
        </div>
      </div>

      {/* Lista / Tabla de Movimientos */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {movimientosFiltrados.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-700">No se encontraron movimientos</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Prueba cambiando los filtros seleccionados o registra un nuevo movimiento para comenzar.
            </p>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL: Tarjetas Nativas para Celular */}
            <div className="md:hidden divide-y divide-slate-100">
              {movimientosAgrupados.map((mov) => {
                const sobranteVinculado = sobrantePorCompraId.get(mov.id)
                const regPor = participantesMap.get(mov.registrado_por)?.nombre || mov.registrado_por
                const esAnulado = mov.estado === 'ANULADO'
                const esGanar = mov.tipo === 'GANAR'
                const estaDevuelto = Boolean(
                  mov.aporte_devuelto ||
                  (mov.aportes_adicionales && mov.aportes_adicionales.some((a) => a.estado === 'DEVUELTO'))
                )
                const nombreSocio = mov.quien_aporto_adicional
                  ? participantesMap.get(mov.quien_aporto_adicional)?.nombre || mov.quien_aporto_adicional
                  : 'Socio'

                return (
                  <div
                    key={mov.id}
                    onClick={() => onVerDetalle(mov)}
                    className={`p-3.5 space-y-2 active:bg-slate-50 transition-colors cursor-pointer ${
                      esAnulado ? 'opacity-60 bg-slate-50/40' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            esGanar ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {esGanar ? (
                            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                          ) : (
                            <ArrowDownRight className="w-4 h-4 stroke-[2.5]" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-black text-slate-900">
                              {mov.codigo}
                              {sobranteVinculado ? ` + ${sobranteVinculado.codigo}` : ''}
                            </span>
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full ${
                                esAnulado
                                  ? 'bg-rose-100 text-rose-700'
                                  : esGanar
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {esAnulado ? 'Anulado' : mov.tipo}
                            </span>
                            {mov.origen_ganancia === 'SOBRANTE_COMPRA' && (
                              <span className="text-[9px] bg-emerald-200 text-emerald-900 px-1 rounded font-bold">
                                Sobrante
                              </span>
                            )}
                            {!esGanar && !esAnulado && (sobranteVinculado || ((mov.monto_sobrante || 0) > 0 && mov.destino_sobrante === 'REPARTO')) && (
                              <span className="text-[9px] bg-emerald-100 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded-full font-black uppercase">
                                + Ganar Sobrante
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 block">{mov.fecha}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span
                          className={`text-sm sm:text-base font-black font-mono block ${
                            esAnulado
                              ? 'line-through text-slate-400'
                              : esGanar
                              ? 'text-emerald-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {esGanar
                            ? `+${formatearMoneda(mov.monto_ganado || 0)}`
                            : formatearMoneda(mov.total_gastado || 0)}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {esGanar
                            ? mov.reparto
                              ? `${mov.reparto.length} participantes`
                              : 'Sin reparto'
                            : `Caja: ${formatearMoneda(mov.monto_asignado || 0)}`}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-800 font-medium line-clamp-2">
                      {mov.descripcion || 'Sin descripción'}
                    </p>

                    {mov.proveedor && (
                      <p className="text-[11px] text-indigo-700 font-semibold truncate">
                        Prov: {mov.proveedor}
                      </p>
                    )}

                    {(mov.monto_adicional || 0) > 0 && (
                      <div
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                          estaDevuelto
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {estaDevuelto ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>Devuelto: +{formatearMoneda(mov.monto_adicional || 0)}</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                            <span>Faltó: +{formatearMoneda(mov.monto_adicional || 0)}</span>
                          </>
                        )}
                        <span className="opacity-80">({nombreSocio})</span>
                      </div>
                    )}

                    {(mov.monto_sobrante || 0) > 0 && (
                      <div
                        onClick={(e) => {
                          if (sobranteVinculado) {
                            e.stopPropagation()
                            onVerDetalle(sobranteVinculado)
                          }
                        }}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] border ${
                          sobranteVinculado
                            ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900 cursor-pointer hover:bg-emerald-100/80'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-emerald-700">↳ Vuelto repartido:</span>
                          <span className="font-mono font-black text-emerald-800">
                            +{formatearMoneda(sobranteVinculado?.monto_ganado ?? mov.monto_sobrante ?? 0)}
                          </span>
                          {sobranteVinculado?.reparto && (
                            <span className="text-[10px] text-emerald-700/80 truncate">
                              ({sobranteVinculado.reparto.length} part.)
                            </span>
                          )}
                        </div>
                        {sobranteVinculado && (
                          <span className="font-mono text-[10px] font-bold bg-white/80 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                            {sobranteVinculado.codigo}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-[10px] text-slate-400 truncate max-w-[150px]">
                        Por: <strong className="text-slate-600">{regPor}</strong>
                      </span>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onVerDetalle(mov)}
                          className="px-2.5 py-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                        >
                          Ver
                        </button>
                        {mov.estado === 'REGISTRADO' && (
                          <button
                            type="button"
                            onClick={() => onEditar(mov)}
                            className="p-1 text-slate-500 hover:text-indigo-600 rounded-lg cursor-pointer"
                            title="Editar"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {mov.estado === 'REGISTRADO' && (
                          <button
                            type="button"
                            onClick={() => onAnular(mov)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            title="Anular"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* VISTA ESCRITORIO: Tabla Completa */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Código / Fecha</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Descripción / Proveedor</th>
                    <th className="py-3 px-4">Registrado Por</th>
                    <th className="py-3 px-4 text-right">Monto Total</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movimientosAgrupados.map((mov) => {
                    const sobranteVinculado = sobrantePorCompraId.get(mov.id)
                    const regPor = participantesMap.get(mov.registrado_por)?.nombre || mov.registrado_por
                    const esAnulado = mov.estado === 'ANULADO'
                    const esGanar = mov.tipo === 'GANAR'

                    return (
                      <tr
                        key={mov.id}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          esAnulado ? 'opacity-60 bg-slate-50/40' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-slate-900">{mov.codigo}</span>
                            {sobranteVinculado && (
                              <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                + {sobranteVinculado.codigo}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{mov.fecha}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          {esGanar ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                              Ganar
                              {mov.origen_ganancia === 'SOBRANTE_COMPRA' && (
                                <span className="ml-1 text-[9px] bg-emerald-200 text-emerald-800 px-1 rounded">
                                  Sobrante
                                </span>
                              )}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                <ArrowDownRight className="w-3 h-3 text-amber-600" />
                                Comprar
                              </span>
                              {(sobranteVinculado || ((mov.monto_sobrante || 0) > 0 && mov.destino_sobrante === 'REPARTO')) && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                                  Ganar
                                  <span className="text-[9px] bg-emerald-200 text-emerald-800 px-1 rounded">
                                    Sobrante
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-medium text-slate-800 truncate" title={mov.descripcion}>
                            {mov.descripcion || 'Sin descripción'}
                          </p>
                          {mov.proveedor && (
                            <p className="text-[11px] text-indigo-600 truncate">
                              Prov: {mov.proveedor}
                            </p>
                          )}
                          {esAnulado && mov.motivo_anulacion && (
                            <p className="text-[11px] text-rose-600 italic">
                              Motivo anulación: {mov.motivo_anulacion}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 font-medium">{regPor}</td>

                        <td className="py-3.5 px-4 text-right">
                          {esGanar ? (
                            <div>
                              <span className="font-black text-sm text-emerald-700">
                                +{formatearMoneda(mov.monto_ganado || 0)}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                {mov.reparto ? `${mov.reparto.length} participantes` : 'Sin reparto'}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="font-black text-sm text-slate-900">
                                {formatearMoneda(mov.total_gastado || 0)}
                              </span>
                              <div className="text-[10px] text-slate-500">
                                Asignado caja: {formatearMoneda(mov.monto_asignado || 0)}
                              </div>
                              {(mov.monto_adicional || 0) > 0 && (() => {
                                const estaDevuelto = Boolean(
                                  mov.aporte_devuelto ||
                                  (mov.aportes_adicionales && mov.aportes_adicionales.some((a) => a.estado === 'DEVUELTO'))
                                )
                                const nombreSocio = mov.quien_aporto_adicional
                                  ? participantesMap.get(mov.quien_aporto_adicional)?.nombre || mov.quien_aporto_adicional
                                  : 'Socio'

                                return (
                                  <div
                                    className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold border shadow-2xs ${
                                      estaDevuelto
                                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                        : 'bg-amber-100 text-amber-900 border-amber-300'
                                    }`}
                                  >
                                    {estaDevuelto ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                        <span>Devuelto: +{formatearMoneda(mov.monto_adicional || 0)}</span>
                                      </>
                                    ) : (
                                      <>
                                        <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                        <span>Faltó: +{formatearMoneda(mov.monto_adicional || 0)}</span>
                                      </>
                                    )}
                                    <span className="font-bold opacity-80">({nombreSocio})</span>
                                  </div>
                                )
                              })()}
                              {(mov.monto_sobrante || 0) > 0 && (
                                <div className="mt-1 flex justify-end">
                                  {sobranteVinculado ? (
                                    <button
                                      type="button"
                                      onClick={() => onVerDetalle(sobranteVinculado)}
                                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                                      title="Ver detalle del reparto del sobrante"
                                    >
                                      <span>↳ {sobranteVinculado.codigo}:</span>
                                      <span className="font-black">
                                        +{formatearMoneda(sobranteVinculado.monto_ganado || 0)}
                                      </span>
                                      {sobranteVinculado.reparto && (
                                        <span className="opacity-80">
                                          ({sobranteVinculado.reparto.length} part.)
                                        </span>
                                      )}
                                      <Eye className="w-3 h-3 text-emerald-600" />
                                    </button>
                                  ) : (
                                    <div className="text-[10px] text-emerald-600 font-medium">
                                      Sobró: −{formatearMoneda(mov.monto_sobrante || 0)} ({mov.destino_sobrante})
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {mov.estado === 'REGISTRADO' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                              Registrado
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                              Anulado
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => onVerDetalle(mov)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                              title="Ver desglose completo"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {mov.estado === 'REGISTRADO' && (
                              <button
                                onClick={() => onEditar(mov)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="Editar este movimiento"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}

                            {mov.estado === 'REGISTRADO' && (
                              <button
                                onClick={() => onAnular(mov)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Anular movimiento con motivo de auditoría"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
