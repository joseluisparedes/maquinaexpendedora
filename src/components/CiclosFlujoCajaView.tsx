import React, { useMemo, useState } from 'react'
import {
  Plus,
  TrendingUp,
  ShoppingBag,
  CheckCircle2,
  Clock,
  Lock,
  Unlock,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronUp,
  X,
  ArrowRight,
  AlertTriangle,
  Activity,
  Users,
} from 'lucide-react'
import type { CicloFlujoCaja, Movimiento, Participante } from '../types'
import {
  calcularDetalleSociosCiclo,
  calcularFlujoCiclo,
  formatearMoneda,
} from '../utils/calculations'
import { useDialog } from '../context/DialogContext'
import { StorageService } from '../utils/storage'

interface CiclosFlujoCajaViewProps {
  ciclosFlujo: CicloFlujoCaja[]
  movimientos: Movimiento[]
  participantes: Participante[]
  usuarioActual: Participante | null
  tableMissing?: boolean
  onCrearCiclo: (ciclo: CicloFlujoCaja) => Promise<void>
  onActualizarCiclo: (ciclo: CicloFlujoCaja) => Promise<void>
  onEliminarCiclo: (id: string) => Promise<void>
}

export const CiclosFlujoCajaView: React.FC<CiclosFlujoCajaViewProps> = ({
  ciclosFlujo,
  movimientos,
  participantes,
  usuarioActual,
  tableMissing = false,
  onCrearCiclo,
  onActualizarCiclo,
  onEliminarCiclo,
}) => {
  const esSocioOAdmin = Boolean(usuarioActual?.es_socio || usuarioActual?.rol_id === 'admin')

  const [modalAbierto, setModalAbierto] = useState(false)
  const [cicloEditando, setCicloEditando] = useState<CicloFlujoCaja | null>(null)
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({})
  const [expandidosSocios, setExpandidosSocios] = useState<Record<string, boolean>>({})
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Estado del formulario
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [movInicioId, setMovInicioId] = useState('')
  const [modoFin, setModoFin] = useState<'ACTIVO' | 'CERRADO'>('ACTIVO')
  const [movFinId, setMovFinId] = useState('')

  // Movimientos activos ordenados cronológicamente (del más antiguo al más reciente)
  const movimientosOrdenados = useMemo(() => {
    return movimientos
      .filter((m) => m.estado === 'REGISTRADO')
      .sort((a, b) => {
        const cmpFecha = a.fecha.localeCompare(b.fecha)
        if (cmpFecha !== 0) return cmpFecha
        const cmpCreado = (a.creado_el || '').localeCompare(b.creado_el || '')
        if (cmpCreado !== 0) return cmpCreado
        return a.id.localeCompare(b.id)
      })
  }, [movimientos])

  const formatOpcionMovimiento = (m: Movimiento) => {
    const monto =
      m.tipo === 'GANAR'
        ? m.monto_ganado || 0
        : m.total_gastado ?? Math.max(0, (m.monto_asignado || 0) + (m.monto_adicional || 0) - (m.monto_sobrante || 0))
    const tipoLabel = m.tipo === 'GANAR' ? 'Ganar +' : 'Comprar -'
    return `${m.fecha} | ${m.codigo} | ${tipoLabel}${formatearMoneda(monto)} | ${m.descripcion}`
  }

  const abrirNuevoModal = () => {
    const primeraCompra =
      movimientosOrdenados.find((m) => m.tipo === 'COMPRAR') || movimientosOrdenados[0]
    const ultimoMov = movimientosOrdenados[movimientosOrdenados.length - 1]
    setCicloEditando(null)
    setNombre('')
    setDescripcion('')
    setMovInicioId(primeraCompra?.id || '')
    setModoFin('ACTIVO')
    setMovFinId(ultimoMov?.id || '')
    setErrorMsg(null)
    setModalAbierto(true)
  }

  const abrirEditarModal = (ciclo: CicloFlujoCaja) => {
    const ultimoMov = movimientosOrdenados[movimientosOrdenados.length - 1]
    setCicloEditando(ciclo)
    setNombre(ciclo.nombre)
    setDescripcion(ciclo.descripcion || '')
    setMovInicioId(ciclo.movimiento_inicio_id)
    setModoFin(ciclo.estado)
    setMovFinId(ciclo.movimiento_fin_id || ultimoMov?.id || '')
    setErrorMsg(null)
    setModalAbierto(true)
  }

  // Previsualización en vivo del flujo dentro del modal
  const previewFlujo = useMemo(() => {
    if (!movInicioId) return null
    const movIni = movimientosOrdenados.find((m) => m.id === movInicioId)
    if (!movIni) return null
    const movFin =
      modoFin === 'CERRADO' && movFinId
        ? movimientosOrdenados.find((m) => m.id === movFinId)
        : undefined

    const cicloSimulado: CicloFlujoCaja = {
      id: 'preview',
      nombre: nombre || 'Vista previa',
      estado: modoFin,
      movimiento_inicio_id: movInicioId,
      fecha_inicio: movIni.fecha,
      movimiento_fin_id: modoFin === 'CERRADO' ? movFinId || undefined : undefined,
      fecha_fin: modoFin === 'CERRADO' ? movFin?.fecha : undefined,
      creado_por: usuarioActual?.id || '',
      creado_el: new Date().toISOString(),
    }
    return calcularFlujoCiclo(cicloSimulado, movimientos)
  }, [movInicioId, modoFin, movFinId, nombre, movimientosOrdenados, movimientos, usuarioActual])

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!esSocioOAdmin) return
    if (!nombre.trim()) {
      setErrorMsg('Ingresa un nombre para identificar este ciclo de flujo.')
      return
    }
    if (!movInicioId) {
      setErrorMsg('Selecciona el movimiento desde donde inicia el ciclo.')
      return
    }
    const movIni = movimientosOrdenados.find((m) => m.id === movInicioId)
    if (!movIni) {
      setErrorMsg('El movimiento inicial seleccionado no es válido.')
      return
    }

    let movFin: Movimiento | undefined
    if (modoFin === 'CERRADO') {
      if (!movFinId) {
        setErrorMsg('Selecciona el movimiento donde termina el ciclo.')
        return
      }
      movFin = movimientosOrdenados.find((m) => m.id === movFinId)
      if (!movFin) {
        setErrorMsg('El movimiento final seleccionado no es válido.')
        return
      }
      const idxIni = movimientosOrdenados.findIndex((m) => m.id === movInicioId)
      const idxFin = movimientosOrdenados.findIndex((m) => m.id === movFinId)
      if (idxFin < idxIni) {
        setErrorMsg('El movimiento de fin no puede ser anterior al movimiento de inicio.')
        return
      }
    }

    setGuardando(true)
    setErrorMsg(null)
    try {
      const ahora = new Date().toISOString()
      if (cicloEditando) {
        const actualizado: CicloFlujoCaja = {
          ...cicloEditando,
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || undefined,
          estado: modoFin,
          movimiento_inicio_id: movInicioId,
          fecha_inicio: movIni.fecha,
          movimiento_fin_id: modoFin === 'CERRADO' ? movFinId : undefined,
          fecha_fin: modoFin === 'CERRADO' ? movFin?.fecha : undefined,
          cerrado_por:
            modoFin === 'CERRADO'
              ? cicloEditando.cerrado_por || usuarioActual?.id
              : undefined,
          actualizado_el: ahora,
        }
        await onActualizarCiclo(actualizado)
      } else {
        const nuevo: CicloFlujoCaja = {
          id: 'flujo-' + Date.now(),
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || undefined,
          estado: modoFin,
          movimiento_inicio_id: movInicioId,
          fecha_inicio: movIni.fecha,
          movimiento_fin_id: modoFin === 'CERRADO' ? movFinId : undefined,
          fecha_fin: modoFin === 'CERRADO' ? movFin?.fecha : undefined,
          creado_por: usuarioActual?.id || '',
          cerrado_por: modoFin === 'CERRADO' ? usuarioActual?.id : undefined,
          creado_el: ahora,
          actualizado_el: ahora,
        }
        await onCrearCiclo(nuevo)
      }
      setModalAbierto(false)
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'No se pudo guardar en Supabase. Verifica que la tabla vending_ciclos_flujo exista.'
      )
    } finally {
      setGuardando(false)
    }
  }

  const handleCerrarRapido = async (ciclo: CicloFlujoCaja) => {
    if (!esSocioOAdmin) return
    const ultimoMov = movimientosOrdenados[movimientosOrdenados.length - 1]
    if (!ultimoMov) return

    const actualizado: CicloFlujoCaja = {
      ...ciclo,
      estado: 'CERRADO',
      movimiento_fin_id: ultimoMov.id,
      fecha_fin: ultimoMov.fecha,
      cerrado_por: usuarioActual?.id,
      actualizado_el: new Date().toISOString(),
    }
    await onActualizarCiclo(actualizado)
  }

  const handleReabrir = async (ciclo: CicloFlujoCaja) => {
    if (!esSocioOAdmin) return
    const actualizado: CicloFlujoCaja = {
      ...ciclo,
      estado: 'ACTIVO',
      movimiento_fin_id: undefined,
      fecha_fin: undefined,
      cerrado_por: undefined,
      actualizado_el: new Date().toISOString(),
    }
    await onActualizarCiclo(actualizado)
  }

  const { confirmar } = useDialog()

  const handleEliminar = async (ciclo: CicloFlujoCaja) => {
    if (!esSocioOAdmin) return
    const ok = await confirmar({
      tipo: 'error',
      titulo: 'Eliminar ciclo de flujo',
      mensaje: `¿Eliminar el ciclo "${ciclo.nombre}"?`,
      detalle: 'Esta acción solo elimina la agrupación del ciclo; no afecta los movimientos ni los saldos.',
      textoConfirmar: 'Eliminar ciclo',
      textoCancelar: 'Cancelar',
      esPeligroso: true,
    })
    if (!ok) return
    await onEliminarCiclo(ciclo.id)
  }

  const getNombreParticipante = (id?: string) => {
    if (!id) return 'Socio'
    return participantes.find((p) => p.id === id)?.nombre || 'Socio'
  }

  const getMovimientoCodigo = (id?: string) => {
    if (!id) return null
    return movimientos.find((m) => m.id === id) || null
  }

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" />
            Ciclos de Flujo de Caja (Inversión vs Recuperación)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Evalúa tramos específicos desde cualquier movimiento (incluso traslapados o del pasado) para validar si se recuperó lo invertido.
          </p>
        </div>

        {esSocioOAdmin ? (
          <button
            type="button"
            onClick={abrirNuevoModal}
            disabled={movimientosOrdenados.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nuevo Ciclo de Flujo
          </button>
        ) : (
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
            Solo lectura (roles de Socios definen los ciclos)
          </span>
        )}
      </div>

      {/* Alerta si falta la tabla en Supabase */}
      {tableMissing && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Falta crear la tabla `vending_ciclos_flujo` en Supabase</p>
            <p className="text-amber-800 mt-0.5">
              Para guardar y leer estos ciclos desde Supabase como fuente de verdad, ejecuta el bloque #10 de{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">supabase_migration.sql</code> en el SQL Editor de tu proyecto Supabase.
            </p>
          </div>
        </div>
      )}

      {/* Lista de ciclos */}
      {ciclosFlujo.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-dashed border-slate-300 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">
              Aún no hay ciclos de flujo de caja creados
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Crea un ciclo eligiendo el movimiento desde donde compraron mercadería y valida cuánto se ha recaudado hasta hoy o hasta un cierre pasado.
            </p>
          </div>
          {esSocioOAdmin && movimientosOrdenados.length > 0 && (
            <button
              type="button"
              onClick={abrirNuevoModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Crear primer ciclo
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {ciclosFlujo.map((ciclo) => {
            const flujo = calcularFlujoCiclo(ciclo, movimientos)
            const fechaRefConfig =
              ciclo.fecha_fin ||
              flujo.movimientosIncluidos[flujo.movimientosIncluidos.length - 1]?.fecha ||
              ciclo.fecha_inicio
            const configVigente = StorageService.getConfiguracionVigente('ganancia', fechaRefConfig)
            const detalleSocios = calcularDetalleSociosCiclo(
              flujo,
              participantes,
              configVigente?.detalles || []
            )
            const movIni = getMovimientoCodigo(ciclo.movimiento_inicio_id)
            const movFin = getMovimientoCodigo(ciclo.movimiento_fin_id)
            const estaExpandido = Boolean(expandidos[ciclo.id])
            const sociosExpandido = Boolean(expandidosSocios[ciclo.id])
            const barraPct = Math.min(100, Math.max(0, flujo.porcentajeRecuperacion))

            return (
              <div
                key={ciclo.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  {/* Header de tarjeta */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            ciclo.estado === 'ACTIVO'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {ciclo.estado === 'ACTIVO' ? (
                            <>
                              <Clock className="w-3 h-3" /> En curso (Hasta hoy)
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" /> Cerrado
                            </>
                          )}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            flujo.recuperado
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {flujo.recuperado ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> Inversión Recuperada
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3" /> En recuperación (Faltan{' '}
                              {formatearMoneda(flujo.faltanteRecuperar)})
                            </>
                          )}
                        </span>
                      </div>

                      <h4 className="text-base font-extrabold text-slate-900">{ciclo.nombre}</h4>
                      {ciclo.descripcion && (
                        <p className="text-xs text-slate-500">{ciclo.descripcion}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-0.5">
                        <span className="font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                          Inicio: {movIni ? `${movIni.codigo} (${movIni.fecha})` : ciclo.fecha_inicio}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                          {ciclo.estado === 'ACTIVO'
                            ? 'Hasta hoy (en vivo)'
                            : movFin
                            ? `Fin: ${movFin.codigo} (${movFin.fecha})`
                            : `Fin: ${ciclo.fecha_fin || ''}`}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-500">
                          Creado por {getNombreParticipante(ciclo.creado_por)}
                        </span>
                      </div>
                    </div>

                    {/* Acciones solo para socios/admin */}
                    {esSocioOAdmin && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ciclo.estado === 'ACTIVO' ? (
                          <button
                            type="button"
                            onClick={() => handleCerrarRapido(ciclo)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            title="Cerrar ciclo hasta el último movimiento"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Cerrar hasta hoy
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReabrir(ciclo)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold cursor-pointer"
                            title="Reabrir ciclo para que siga contando hasta hoy"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            Reabrir
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => abrirEditarModal(ciclo)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                          title="Editar ciclo"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminar(ciclo)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Eliminar ciclo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Métricas del ciclo */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
                      <p className="text-[11px] font-bold text-amber-900 uppercase flex items-center gap-1">
                        <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                        Total Invertido ({flujo.cantidadCompras})
                      </p>
                      <p className="text-xl font-black text-amber-950 mt-1">
                        {formatearMoneda(flujo.totalInvertido)}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                      <p className="text-[11px] font-bold text-emerald-900 uppercase flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                        Total Recaudado ({flujo.cantidadGanancias})
                      </p>
                      <p className="text-xl font-black text-emerald-950 mt-1">
                        {formatearMoneda(flujo.totalRecaudado)}
                      </p>
                    </div>

                    <div
                      className={`p-3.5 rounded-xl border ${
                        flujo.flujoNeto >= 0
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-slate-900 text-white border-slate-800'
                      }`}
                    >
                      <p className="text-[11px] font-bold uppercase opacity-85">
                        Flujo Neto del Ciclo
                      </p>
                      <p className="text-xl font-black mt-1">
                        {flujo.flujoNeto >= 0 ? '+' : ''}
                        {formatearMoneda(flujo.flujoNeto)}
                      </p>
                    </div>
                  </div>

                  {/* Barra de progreso de recuperación */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-600">
                        Progreso de recuperación de inversión
                      </span>
                      <span
                        className={
                          flujo.recuperado ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        {flujo.porcentajeRecuperacion}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          flujo.recuperado ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${barraPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Detalle por Socios / Participantes (Colapsable con toggle) */}
                  {detalleSocios.length > 0 && sociosExpandido && (
                    <div className="bg-slate-50/80 rounded-xl border border-slate-200/80 p-3.5 space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-indigo-600" />
                          Detalle por Socios y Participantes
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          Reparto bruto recaudado vs utilidad neta del ciclo
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                              <th className="py-1.5 pr-3">Participante</th>
                              <th className="py-1.5 pr-3 text-right">Recaudado (Bruto)</th>
                              <th className="py-1.5 pr-3 text-right">Utilidad Neta</th>
                              <th className="py-1.5 text-right">Aporte Extra Compras</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/60">
                            {detalleSocios.map((s) => (
                              <tr key={s.participante_id} className="hover:bg-white/70">
                                <td className="py-2 pr-3">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-800">{s.nombre}</span>
                                    {s.porcentaje_ganancia > 0 && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        {s.porcentaje_ganancia}%
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-slate-400">{s.rol}</span>
                                </td>
                                <td className="py-2 pr-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                                  {formatearMoneda(s.recaudado_asignado)}
                                </td>
                                <td
                                  className={`py-2 pr-3 text-right font-black whitespace-nowrap ${
                                    s.utilidad_neta_ciclo > 0
                                      ? 'text-indigo-700'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {formatearMoneda(s.utilidad_neta_ciclo)}
                                </td>
                                <td className="py-2 text-right whitespace-nowrap">
                                  {s.aporte_extra > 0 ? (
                                    <div className="inline-flex flex-col items-end">
                                      <span className="font-bold text-slate-800">
                                        {formatearMoneda(s.aporte_extra)}
                                      </span>
                                      <span
                                        className={`text-[10px] font-bold ${
                                          s.aporte_pendiente > 0
                                            ? 'text-amber-700'
                                            : 'text-emerald-600'
                                        }`}
                                      >
                                        {s.aporte_pendiente > 0
                                          ? `Pendiente: ${formatearMoneda(s.aporte_pendiente)}`
                                          : 'Devuelto'}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Toggles ver detalle por socios y movimientos */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      {detalleSocios.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandidosSocios((prev) => ({
                              ...prev,
                              [ciclo.id]: !prev[ciclo.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-indigo-700 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-indigo-600" />
                          {sociosExpandido ? (
                            <>
                              Ocultar detalle por socios ({detalleSocios.length})
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              Ver detalle por socios ({detalleSocios.length})
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandidos((prev) => ({ ...prev, [ciclo.id]: !prev[ciclo.id] }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        {estaExpandido ? (
                          <>
                            <ChevronUp className="w-4 h-4" /> Ocultar movimientos del ciclo (
                            {flujo.movimientosIncluidos.length})
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" /> Ver movimientos del ciclo (
                            {flujo.movimientosIncluidos.length})
                          </>
                        )}
                      </button>
                    </div>

                    {flujo.aportesPendientes > 0 && (
                      <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                        Aportes por devolver: {formatearMoneda(flujo.aportesPendientes)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Lista desplegable de movimientos con flujo acumulado */}
                {estaExpandido && (
                  <div className="bg-slate-50/80 border-t border-slate-200 px-5 py-3 overflow-x-auto">
                    {flujo.movimientosIncluidos.length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">
                        No hay movimientos activos dentro de este rango.
                      </p>
                    ) : (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                            <th className="py-2 pr-3">Fecha</th>
                            <th className="py-2 pr-3">Código</th>
                            <th className="py-2 pr-3">Tipo</th>
                            <th className="py-2 pr-3">Descripción</th>
                            <th className="py-2 pr-3 text-right">Monto</th>
                            <th className="py-2 text-right">Flujo Acumulado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60">
                          {(() => {
                            const idsIncluidos = new Set(flujo.movimientosIncluidos.map((x) => x.id))
                            const sobrantePorCompra = new Map<string, Movimiento>()
                            const idsSobrantesAgrupados = new Set<string>()

                            for (const item of flujo.movimientosIncluidos) {
                              if (item.tipo === 'COMPRAR' && item.movimiento_sobrante_repartido_id) {
                                const sob = flujo.movimientosIncluidos.find(
                                  (x) => x.id === item.movimiento_sobrante_repartido_id
                                )
                                if (sob) {
                                  sobrantePorCompra.set(item.id, sob)
                                  idsSobrantesAgrupados.add(sob.id)
                                }
                              }
                            }
                            for (const item of flujo.movimientosIncluidos) {
                              if (
                                item.tipo === 'GANAR' &&
                                item.origen_ganancia === 'SOBRANTE_COMPRA' &&
                                item.origen_movimiento_id &&
                                idsIncluidos.has(item.origen_movimiento_id) &&
                                !sobrantePorCompra.has(item.origen_movimiento_id)
                              ) {
                                sobrantePorCompra.set(item.origen_movimiento_id, item)
                                idsSobrantesAgrupados.add(item.id)
                              }
                            }

                            const filasAgrupadas = flujo.movimientosIncluidos.filter(
                              (x) => !idsSobrantesAgrupados.has(x.id)
                            )

                            let acumulado = 0
                            return filasAgrupadas.map((m) => {
                              const esGanar = m.tipo === 'GANAR'
                              const sobVinculado = !esGanar ? sobrantePorCompra.get(m.id) : undefined
                              const monto = esGanar
                                ? m.monto_ganado || 0
                                : m.total_gastado ??
                                  Math.max(
                                    0,
                                    (m.monto_asignado || 0) +
                                      (m.monto_adicional || 0) -
                                      (m.monto_sobrante || 0)
                                  )
                              const montoSobrante = sobVinculado ? sobVinculado.monto_ganado || 0 : 0
                              acumulado = Number(
                                (acumulado + (esGanar ? monto : -monto + montoSobrante)).toFixed(2)
                              )

                              return (
                                <tr key={m.id} className="hover:bg-white/70">
                                  <td className="py-2 pr-3 font-medium text-slate-600 whitespace-nowrap">
                                    {m.fecha}
                                  </td>
                                  <td className="py-2 pr-3 font-bold text-slate-800 whitespace-nowrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span>{m.codigo}</span>
                                      {sobVinculado && (
                                        <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                          + {sobVinculado.codigo}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2 pr-3 whitespace-nowrap">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          esGanar
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}
                                      >
                                        {esGanar ? 'Ganar' : 'Comprar'}
                                      </span>
                                      {sobVinculado && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                                          + Ganar Sobrante
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2 pr-3 text-slate-700">
                                    <div>{m.descripcion}</div>
                                    {sobVinculado && (
                                      <div className="text-[10px] text-emerald-700 font-medium">
                                        ↳ {sobVinculado.descripcion}
                                      </div>
                                    )}
                                  </td>
                                  <td
                                    className={`py-2 pr-3 text-right font-bold whitespace-nowrap ${
                                      esGanar ? 'text-emerald-700' : 'text-amber-800'
                                    }`}
                                  >
                                    <div>
                                      {esGanar ? '+' : '-'}
                                      {formatearMoneda(monto)}
                                    </div>
                                    {sobVinculado && (
                                      <div className="text-emerald-700">
                                        +{formatearMoneda(montoSobrante)}
                                      </div>
                                    )}
                                  </td>
                                  <td
                                    className={`py-2 text-right font-black whitespace-nowrap ${
                                      acumulado >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                    }`}
                                  >
                                    {acumulado >= 0 ? '+' : ''}
                                    {formatearMoneda(acumulado)}
                                  </td>
                                </tr>
                              )
                            })
                          })()}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Crear / Editar Ciclo de Flujo */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-t-[32px] sm:rounded-3xl shadow-2xl border-t sm:border border-slate-200 max-w-xl w-full max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
              <div>
                <h3 className="font-bold text-sm sm:text-base">
                  {cicloEditando ? 'Editar Ciclo de Flujo' : 'Nuevo Ciclo de Flujo de Caja'}
                </h3>
                <p className="text-[11px] text-indigo-200">
                  Elige desde qué movimiento iniciar y hasta dónde evaluar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="p-1.5 text-white/70 hover:text-white rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGuardar} className="p-5 overflow-y-auto space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px]">
                  Nombre del Ciclo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Compra Noviembre → Recuperación"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-xs focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px]">
                  Nota / Objetivo (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Validar si recuperamos el abastecimiento de Makro y Mercado"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px]">
                  1. Movimiento de Inicio *
                </label>
                <select
                  required
                  value={movInicioId}
                  onChange={(e) => setMovInicioId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-xs"
                >
                  {movimientosOrdenados.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatOpcionMovimiento(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5 text-[11px]">
                  2. ¿Dónde termina este ciclo?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModoFin('ACTIVO')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      modoFin === 'ACTIVO'
                        ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <p className="font-bold text-xs">🔄 En curso (Hasta hoy)</p>
                    <p className="text-[10px] text-slate-500">
                      Sigue sumando nuevos movimientos automáticamente
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoFin('CERRADO')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      modoFin === 'CERRADO'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <p className="font-bold text-xs">🔒 Cerrado en un movimiento</p>
                    <p
                      className={`text-[10px] ${
                        modoFin === 'CERRADO' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Ideal para ciclos del pasado o cortes fijos
                    </p>
                  </button>
                </div>

                {modoFin === 'CERRADO' && (
                  <div className="mt-2.5">
                    <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">
                      Movimiento de Fin *
                    </label>
                    <select
                      required
                      value={movFinId}
                      onChange={(e) => setMovFinId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-xs"
                    >
                      {movimientosOrdenados.map((m) => (
                        <option key={m.id} value={m.id}>
                          {formatOpcionMovimiento(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Previsualización en vivo */}
              {previewFlujo && (
                <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-indigo-300 uppercase">
                      Vista Previa del Flujo ({previewFlujo.movimientosIncluidos.length} movs)
                    </span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                        previewFlujo.recuperado
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {previewFlujo.porcentajeRecuperacion}% recuperado
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white/10 rounded-xl p-2">
                      <p className="text-[10px] text-slate-300">Invertido</p>
                      <p className="font-black text-amber-300">
                        {formatearMoneda(previewFlujo.totalInvertido)}
                      </p>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <p className="text-[10px] text-slate-300">Recaudado</p>
                      <p className="font-black text-emerald-300">
                        {formatearMoneda(previewFlujo.totalRecaudado)}
                      </p>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2">
                      <p className="text-[10px] text-slate-300">Flujo Neto</p>
                      <p className="font-black text-white">
                        {previewFlujo.flujoNeto >= 0 ? '+' : ''}
                        {formatearMoneda(previewFlujo.flujoNeto)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-1/3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="w-2/3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold cursor-pointer"
                >
                  {guardando
                    ? 'Guardando en Supabase...'
                    : cicloEditando
                    ? 'Guardar Cambios'
                    : 'Crear Ciclo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
