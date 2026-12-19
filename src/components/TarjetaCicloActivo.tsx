import React, { useState } from 'react'
import {
  ShoppingBag,
  TrendingUp,
  CheckCircle2,
  Clock,
  Eye,
  XCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Edit3,
  Trash2,
} from 'lucide-react'
import type { CicloMaquina, Movimiento, Participante } from '../types'
import { formatearMoneda } from '../utils/calculations'

interface TarjetaCicloActivoProps {
  ciclo: CicloMaquina | null
  movimientos: Movimiento[]
  usuarioActual: Participante
  onAbrirCerrarAbastecimiento?: () => void
  onAbrirComprar?: () => void
  onAbrirGanar?: () => void
  onVerDetalleCiclo?: (ciclo: CicloMaquina) => void
  onCancelarCiclo?: (cicloId: string) => Promise<void>
  onEditarCiclo?: (ciclo: CicloMaquina) => void
  onEliminarCiclo?: (ciclo: CicloMaquina) => void
}

export const TarjetaCicloActivo: React.FC<TarjetaCicloActivoProps> = ({
  ciclo,
  movimientos,
  usuarioActual,
  onVerDetalleCiclo,
  onCancelarCiclo,
  onEditarCiclo,
  onEliminarCiclo,
}) => {
  const [zoomModal, setZoomModal] = useState<{
    fotos: string[]
    indice: number
    titulo: string
  } | null>(null)
  const esAdmin = usuarioActual.rol === 'Administrador'

  if (!ciclo || ciclo.estado === 'CERRADO') return null

  const esAbastecimiento = ciclo.tipo === 'ABASTECIMIENTO'
  const movVinculado = ciclo.movimiento_ids && ciclo.movimiento_ids.length > 0
    ? movimientos.find((m) => ciclo.movimiento_ids?.includes(m.id))
    : null

  const tieneCompraRegistrada = esAbastecimiento && Boolean(movVinculado || ciclo.estado === 'EN_PROCESO')

  const fotosAntes =
    ciclo.fotos_antes_urls && ciclo.fotos_antes_urls.length > 0
      ? ciclo.fotos_antes_urls.filter(Boolean)
      : ciclo.foto_antes_url
      ? [ciclo.foto_antes_url]
      : []

  const fotosDespues =
    ciclo.fotos_despues_urls && ciclo.fotos_despues_urls.length > 0
      ? ciclo.fotos_despues_urls.filter(Boolean)
      : ciclo.foto_despues_url
      ? [ciclo.foto_despues_url]
      : []

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
      {/* Cabecera compacta del Ciclo */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 ${
              esAbastecimiento ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
          >
            {esAbastecimiento ? (
              <ShoppingBag className="w-4 h-4" />
            ) : (
              <TrendingUp className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-900">
                {ciclo.codigo}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  esAbastecimiento
                    ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                }`}
              >
                {esAbastecimiento ? 'Abastecimiento' : 'Ganancia'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {ciclo.iniciado_por_nombre || 'Operadora'} · {ciclo.hora_inicio}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onVerDetalleCiclo && (
            <button
              type="button"
              onClick={() => onVerDetalleCiclo(ciclo)}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 active:scale-95 rounded-xl transition-all cursor-pointer"
            >
              Detalle
            </button>
          )}

          {onEditarCiclo && (
            <button
              type="button"
              onClick={() => onEditarCiclo(ciclo)}
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:scale-95 rounded-xl transition-all cursor-pointer"
              title="Editar ciclo"
              aria-label="Editar ciclo"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          {onEliminarCiclo && (
            <button
              type="button"
              onClick={() => onEliminarCiclo(ciclo)}
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 rounded-xl transition-all cursor-pointer"
              title="Eliminar ciclo y movimientos"
              aria-label="Eliminar ciclo"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {esAdmin && onCancelarCiclo && !onEliminarCiclo && (
            <button
              type="button"
              onClick={() => onCancelarCiclo(ciclo.id)}
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-95 rounded-xl transition-all cursor-pointer"
              title="Cancelar ciclo activo (Solo Admin)"
              aria-label="Cancelar ciclo"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Stepper limpio y escaneable */}
      {esAbastecimiento ? (
        <div className="grid grid-cols-3 gap-2 text-xs">
          {/* Paso 1: Foto Antes */}
          <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 text-emerald-950 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                1. Foto
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <p className="font-semibold leading-tight text-[11px]">Antes</p>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] text-emerald-700 font-medium">
                {fotosAntes.length > 0 ? `${fotosAntes.length} foto${fotosAntes.length > 1 ? 's' : ''}` : 'Listo'}
              </span>
              {fotosAntes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setZoomModal({
                      fotos: fotosAntes,
                      indice: 0,
                      titulo: `Fotos ANTES (${fotosAntes.length})`,
                    })
                  }
                  className="p-1 -m-1 text-emerald-700 hover:bg-emerald-100 active:scale-95 rounded-lg cursor-pointer"
                  title="Ver fotos antes"
                  aria-label="Ver fotos antes"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Paso 2: Compra de Mercadería */}
          <div
            className={`p-2.5 rounded-xl border flex flex-col justify-between ${
              tieneCompraRegistrada
                ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                : 'bg-amber-50/70 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wide">
                2. Compra
              </span>
              {tieneCompraRegistrada ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-600" />
              )}
            </div>
            <p className="font-semibold leading-tight text-[11px]">Mercadería</p>
            <span className="text-[10px] mt-1.5 font-medium tabular-nums">
              {tieneCompraRegistrada
                ? movVinculado
                  ? formatearMoneda(movVinculado.total_gastado || 0)
                  : 'Registrada'
                : 'Pendiente'}
            </span>
          </div>

          {/* Paso 3: Foto Después y Cierre */}
          <div
            className={`p-2.5 rounded-xl border flex flex-col justify-between ${
              fotosDespues.length > 0
                ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                : tieneCompraRegistrada
                ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                : 'bg-slate-50 border-slate-200/80 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wide">
                3. Cierre
              </span>
              {fotosDespues.length > 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
            </div>
            <p className="font-semibold leading-tight text-[11px]">Después</p>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] font-medium">
                {fotosDespues.length > 0
                  ? `${fotosDespues.length} foto${fotosDespues.length > 1 ? 's' : ''}`
                  : 'Pendiente'}
              </span>
              {fotosDespues.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setZoomModal({
                      fotos: fotosDespues,
                      indice: 0,
                      titulo: `Fotos DESPUÉS (${fotosDespues.length})`,
                    })
                  }
                  className="p-1 -m-1 text-emerald-700 hover:bg-emerald-100 active:scale-95 rounded-lg cursor-pointer"
                  title="Ver fotos después"
                  aria-label="Ver fotos después"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Stepper para Ruta de Ganancia */
        <div className="grid grid-cols-2 gap-2 text-xs">
          {/* Paso 1: Foto Antes de Sacar Dinero */}
          <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 text-emerald-950 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                1. Foto previa
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] font-semibold">
                {fotosAntes.length > 0 ? `${fotosAntes.length} foto${fotosAntes.length > 1 ? 's' : ''}` : 'Auditado'}
              </span>
              {fotosAntes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setZoomModal({
                      fotos: fotosAntes,
                      indice: 0,
                      titulo: `Fotos PREVIAS (${fotosAntes.length})`,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 bg-emerald-100/80 hover:bg-emerald-200/70 active:scale-95 rounded-lg cursor-pointer transition-all"
                  title="Ver foto antes"
                >
                  <Eye className="w-3 h-3" />
                  Ver
                </button>
              )}
            </div>
          </div>

          {/* Paso 2: Conteo y Reparto Automático */}
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/90 text-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                2. Recaudación
              </span>
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <span className="text-[11px] font-semibold text-slate-700 mt-1 tabular-nums">
              {movVinculado ? `+${formatearMoneda(movVinculado.monto_ganado || 0)}` : 'Por registrar'}
            </span>
          </div>
        </div>
      )}

      {/* Modal Zoom Foto con Carrusel */}
      {zoomModal && (
        <div
          onClick={() => setZoomModal(null)}
          className="fixed inset-0 z-60 bg-black/90 flex flex-col items-center justify-center p-4 cursor-pointer animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full flex flex-col items-center"
          >
            <div className="w-full flex items-center justify-between text-white text-xs font-bold mb-2 px-1">
              <span>{zoomModal.titulo}</span>
              <button
                type="button"
                onClick={() => setZoomModal(null)}
                className="p-1 hover:bg-white/20 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="relative w-full max-h-[80vh] flex items-center justify-center">
              <img
                src={zoomModal.fotos[zoomModal.indice]}
                alt="Vista ampliada"
                className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />

              {zoomModal.fotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomModal((prev) =>
                        prev
                          ? {
                              ...prev,
                              indice: (prev.indice - 1 + prev.fotos.length) % prev.fotos.length,
                            }
                          : null
                      )
                    }
                    className="absolute left-2 p-2 bg-black/50 hover:bg-black/70 text-white rounded-full cursor-pointer backdrop-blur-xs transition-colors"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setZoomModal((prev) =>
                        prev
                          ? {
                              ...prev,
                              indice: (prev.indice + 1) % prev.fotos.length,
                            }
                          : null
                      )
                    }
                    className="absolute right-2 p-2 bg-black/50 hover:bg-black/70 text-white rounded-full cursor-pointer backdrop-blur-xs transition-colors"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}
            </div>

            {zoomModal.fotos.length > 1 && (
              <div className="flex items-center gap-1.5 mt-3">
                {zoomModal.fotos.map((_, i) => (
                  <span
                    key={i}
                    className={`w-2 h-2 rounded-full transition-all ${
                      i === zoomModal.indice ? 'bg-white scale-125' : 'bg-white/40'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
