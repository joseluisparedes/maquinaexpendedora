import React, { useState, useMemo } from 'react'
import {
  Wallet,
  Users,
  Store,
  ChevronRight,
} from 'lucide-react'
import type { Movimiento, Participante } from '../types'
import { calcularBalance, formatearMoneda } from '../utils/calculations'
import { DetalleGananciaPersonaModal } from './DetalleGananciaPersonaModal'

interface DashboardViewProps {
  movimientos: Movimiento[]
  participantes: Participante[]
  onNuevoMovimiento: () => void
  onVerMovimientos: () => void
  onAbrirDetalleCaja?: () => void
  onVerMovimiento?: (m: Movimiento) => void
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  movimientos,
  participantes,
  onAbrirDetalleCaja,
  onVerMovimiento,
}) => {
  const [filtroPeriodo, setFiltroPeriodo] = useState<'todo' | 'este-mes' | 'mes-anterior' | 'esta-semana'>('todo')
  const [personaSeleccionada, setPersonaSeleccionada] = useState<Participante | null>(null)

  // Filtrado de movimientos por fecha
  const movimientosFiltrados = useMemo(() => {
    if (filtroPeriodo === 'todo') return movimientos

    const hoy = new Date()
    return movimientos.filter((m) => {
      const fechaMov = new Date(m.fecha + 'T00:00:00')

      if (filtroPeriodo === 'este-mes') {
        return (
          fechaMov.getMonth() === hoy.getMonth() &&
          fechaMov.getFullYear() === hoy.getFullYear()
        )
      }
      if (filtroPeriodo === 'mes-anterior') {
        const mesAnterior = hoy.getMonth() === 0 ? 11 : hoy.getMonth() - 1
        const anioMesAnterior = hoy.getMonth() === 0 ? hoy.getFullYear() - 1 : hoy.getFullYear()
        return (
          fechaMov.getMonth() === mesAnterior &&
          fechaMov.getFullYear() === anioMesAnterior
        )
      }
      if (filtroPeriodo === 'esta-semana') {
        const hace7Dias = new Date()
        hace7Dias.setHours(0, 0, 0, 0)
        hace7Dias.setDate(hace7Dias.getDate() - 7)
        return fechaMov >= hace7Dias
      }
      return true
    })
  }, [movimientos, filtroPeriodo])

  const balance = useMemo(() => calcularBalance(movimientosFiltrados), [movimientosFiltrados])

  // Desglose por participante (cuánto ha ganado y cuánto ha aportado)
  const resumenParticipantes = useMemo(() => {
    const mapa = new Map<
      string,
      {
        id: string
        nombre: string
        rol: string
        es_socio: boolean
        gananciasRecibidas: number
        sobrantesRecibidos: number
        aportesAdicionales: number
        aportesPendientes: number
      }
    >()

    participantes.forEach((p) => {
      mapa.set(p.id, {
        id: p.id,
        nombre: p.nombre,
        rol: p.rol,
        es_socio: p.es_socio,
        gananciasRecibidas: 0,
        sobrantesRecibidos: 0,
        aportesAdicionales: 0,
        aportesPendientes: 0,
      })
    })

    movimientosFiltrados
      .filter((m) => m.estado === 'REGISTRADO')
      .forEach((mov) => {
        if (mov.tipo === 'GANAR' && mov.reparto) {
          mov.reparto.forEach((rep) => {
            const part = mapa.get(rep.participante_id)
            if (part) {
              if (mov.origen_ganancia === 'SOBRANTE_COMPRA') {
                part.sobrantesRecibidos += rep.monto
              } else {
                part.gananciasRecibidas += rep.monto
              }
            }
          })
        } else if (mov.tipo === 'COMPRAR') {
          if (mov.aportes_adicionales) {
            mov.aportes_adicionales.forEach((ap) => {
              const part = mapa.get(ap.participante_id)
              if (part) {
                part.aportesAdicionales += ap.monto
                if (ap.estado === 'PENDIENTE') {
                  part.aportesPendientes += ap.monto
                }
              }
            })
          } else if (mov.quien_aporto_adicional && (mov.monto_adicional || 0) > 0) {
            const part = mapa.get(mov.quien_aporto_adicional)
            if (part) {
              part.aportesAdicionales += mov.monto_adicional || 0
              part.aportesPendientes += mov.monto_adicional || 0
            }
          }
        }
      })

    return Array.from(mapa.values())
  }, [participantes, movimientosFiltrados])

  // Agrupación por proveedores
  const gastosPorProveedor = useMemo(() => {
    const provs: Record<string, number> = {}
    movimientosFiltrados
      .filter((m) => m.estado === 'REGISTRADO' && m.tipo === 'COMPRAR')
      .forEach((m) => {
        const proveedor = m.proveedor?.trim() || 'Sin proveedor especificado'
        provs[proveedor] = (provs[proveedor] || 0) + (m.total_gastado || 0)
      })
    return Object.entries(provs).sort((a, b) => b[1] - a[1])
  }, [movimientosFiltrados])

  const mostrarResumenFondo =
    balance.totalAdicionalAportado > 0 ||
    balance.totalAportesPendientes > 0 ||
    balance.totalSobrantesCaja > 0

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Selector de Periodo minimalista (Segmented Control) */}
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-xl max-w-md">
        {[
          { id: 'todo', label: 'Todo' },
          { id: 'este-mes', label: 'Este mes' },
          { id: 'mes-anterior', label: 'Mes ant.' },
          { id: 'esta-semana', label: '7 días' },
        ].map((op) => (
          <button
            key={op.id}
            type="button"
            onClick={() => setFiltroPeriodo(op.id as any)}
            className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] truncate ${
              filtroPeriodo === op.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {op.label}
          </button>
        ))}
      </div>

      {/* Tarjetas KPI limpias (2x2 en celular, 4 en escritorio) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Ganado */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <span className="text-[11px] font-semibold text-slate-500">
            Ganado
          </span>
          <p className="text-xl sm:text-2xl font-black text-emerald-700 tracking-tight tabular-nums mt-1.5">
            {formatearMoneda(balance.totalGanado)}
          </p>
        </div>

        {/* Gastado */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <span className="text-[11px] font-semibold text-slate-500">
            Gastado
          </span>
          <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums mt-1.5">
            {formatearMoneda(balance.totalGastado)}
          </p>
        </div>

        {/* Utilidad Neta */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <span className="text-[11px] font-semibold text-slate-500">
            Utilidad neta
          </span>
          <p
            className={`text-xl sm:text-2xl font-black tracking-tight tabular-nums mt-1.5 ${
              balance.resultadoNeto >= 0 ? 'text-indigo-700' : 'text-rose-600'
            }`}
          >
            {formatearMoneda(balance.resultadoNeto)}
          </p>
        </div>

        {/* Saldo en Caja */}
        <div
          onClick={onAbrirDetalleCaja}
          role={onAbrirDetalleCaja ? 'button' : undefined}
          tabIndex={onAbrirDetalleCaja ? 0 : undefined}
          className={`bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-indigo-500/20 flex flex-col justify-between transition-all ${
            onAbrirDetalleCaja
              ? 'cursor-pointer hover:border-indigo-400 active:scale-[0.98] group'
              : ''
          }`}
          title={onAbrirDetalleCaja ? 'Haz clic para ver el detalle y arqueo de caja' : undefined}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-indigo-200/90">
              Saldo en caja
            </span>
            <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-1">
            <p className="text-xl sm:text-2xl font-black tracking-tight text-white tabular-nums">
              {formatearMoneda(balance.saldoCaja)}
            </p>
            {onAbrirDetalleCaja && (
              <span className="text-[10px] text-indigo-300 group-hover:text-white transition-colors">
                Ver ›
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Resumen compacto de aportes y sobrantes (solo valores > 0) */}
      {mostrarResumenFondo && (
        <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs">
          {balance.totalAdicionalAportado > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Aportes puestos:</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatearMoneda(balance.totalAdicionalAportado)}
              </span>
            </div>
          )}
          {balance.totalAportesPendientes > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Por devolver:</span>
              <span className="font-bold text-amber-700 tabular-nums">
                {formatearMoneda(balance.totalAportesPendientes)}
              </span>
            </div>
          )}
          {balance.totalSobrantesCaja > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Sobrantes en caja:</span>
              <span className="font-bold text-emerald-700 tabular-nums">
                {formatearMoneda(balance.totalSobrantesCaja)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Gráficos Visuales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Comparativa Ganado vs Gastado */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Ganado vs. Gastado</h3>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {movimientosFiltrados.filter((m) => m.estado === 'REGISTRADO').length} movs ·{' '}
              <strong className="text-slate-800">
                {balance.totalGanado > 0
                  ? `${((balance.resultadoNeto / balance.totalGanado) * 100).toFixed(1)}%`
                  : '0%'}
              </strong>{' '}
              margen
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Ingresos</span>
                <span className="text-emerald-700 font-bold tabular-nums">
                  {formatearMoneda(balance.totalGanado)}
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      balance.totalGanado + balance.totalGastado > 0
                        ? Math.min(100, Math.max(4, (balance.totalGanado / (balance.totalGanado + balance.totalGastado)) * 100))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Compras</span>
                <span className="text-amber-700 font-bold tabular-nums">
                  {formatearMoneda(balance.totalGastado)}
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-amber-500 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      balance.totalGanado + balance.totalGastado > 0
                        ? Math.min(100, Math.max(4, (balance.totalGastado / (balance.totalGanado + balance.totalGastado)) * 100))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Reparto Acumulado por Participante */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Reparto por Participante</h3>
            <Users className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-1.5">
            {resumenParticipantes.map((p) => {
              const totalRecibido = p.gananciasRecibidas + p.sobrantesRecibidos
              const porcentajeDelTotal =
                balance.totalGanado > 0 ? (totalRecibido / balance.totalGanado) * 100 : 0

              return (
                <div
                  key={p.nombre}
                  onClick={() => setPersonaSeleccionada(participantes.find((part) => part.id === p.id) || null)}
                  role="button"
                  tabIndex={0}
                  className="space-y-1 p-2 -mx-2 rounded-xl hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                        {p.nombre}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {p.rol}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatearMoneda(totalRecibido)}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-600 transition-colors" />
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, porcentajeDelTotal))}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Estado de Cuenta por Participante (Tarjetas en móvil, Tabla en escritorio) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Estado de Cuenta</h3>
          <span className="text-[11px] text-slate-400">Toca para ver detalle</span>
        </div>

        {/* Vista móvil compacta */}
        <div className="divide-y divide-slate-100 md:hidden">
          {resumenParticipantes.map((part) => {
            const totalPercibido = part.gananciasRecibidas + part.sobrantesRecibidos
            return (
              <div
                key={part.id}
                onClick={() => setPersonaSeleccionada(participantes.find((p) => p.id === part.id) || null)}
                role="button"
                tabIndex={0}
                className="px-4 py-3 flex items-center justify-between gap-2 active:bg-slate-50 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{part.nombre}</p>
                  <p className="text-[11px] text-slate-400">{part.rol}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <p className="text-xs font-bold text-indigo-700">
                      {formatearMoneda(totalPercibido)}
                    </p>
                    {part.aportesPendientes > 0 && (
                      <p className="text-[10px] font-semibold text-amber-700">
                        +{formatearMoneda(part.aportesPendientes)} pend.
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </div>
              </div>
            )
          })}
        </div>

        {/* Vista escritorio */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Participante</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4 text-right">Ganancias</th>
                <th className="py-3 px-4 text-right">Sobrantes</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Aportes</th>
                <th className="py-3 px-4 text-right">Pendiente</th>
                <th className="py-3 px-4 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resumenParticipantes.map((part) => {
                const totalPercibido = part.gananciasRecibidas + part.sobrantesRecibidos
                return (
                  <tr
                    key={part.nombre}
                    onClick={() => setPersonaSeleccionada(participantes.find((p) => p.id === part.id) || null)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        {part.nombre.charAt(0)}
                      </div>
                      <span className="group-hover:text-indigo-600 transition-colors font-bold">
                        {part.nombre}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {part.rol}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-700 tabular-nums">
                      {formatearMoneda(part.gananciasRecibidas)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-700 tabular-nums">
                      {formatearMoneda(part.sobrantesRecibidos)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-indigo-700 tabular-nums">
                      {formatearMoneda(totalPercibido)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                      {formatearMoneda(part.aportesAdicionales)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-amber-600 tabular-nums">
                      {part.aportesPendientes > 0 ? formatearMoneda(part.aportesPendientes) : '—'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPersonaSeleccionada(participantes.find((p) => p.id === part.id) || null)
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer"
                      >
                        <span>Detalle</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compras por Proveedor */}
      {gastosPorProveedor.length > 0 && (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Compras por Proveedor</h3>
            <Store className="w-4 h-4 text-slate-400" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {gastosPorProveedor.map(([prov, total]) => (
              <div key={prov} className="px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 truncate">{prov}</span>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-xs font-bold text-slate-900 block">
                    {formatearMoneda(total)}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {balance.totalGastado > 0
                      ? `${((total / balance.totalGastado) * 100).toFixed(0)}%`
                      : '100%'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de Detalle de Ganancias por Persona */}
      <DetalleGananciaPersonaModal
        isOpen={Boolean(personaSeleccionada)}
        onClose={() => setPersonaSeleccionada(null)}
        participante={personaSeleccionada}
        movimientos={movimientosFiltrados}
        onVerMovimiento={onVerMovimiento}
      />
    </div>
  )
}
