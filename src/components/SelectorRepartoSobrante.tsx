import React from 'react'
import { Check, Users } from 'lucide-react'
import type { ConfigReparto, Participante, PorcentajeDetalle } from '../types'
import { calcularReparto, formatearMoneda } from '../utils/calculations'

interface SelectorRepartoSobranteProps {
  participantes: Participante[]
  seleccionadosIds: string[]
  onToggleParticipante: (id: string) => void
  porcentajesSobrante: PorcentajeDetalle[]
  montoSobrante: number
  configGanancia?: ConfigReparto
}

export const SelectorRepartoSobrante: React.FC<SelectorRepartoSobranteProps> = ({
  participantes,
  seleccionadosIds,
  onToggleParticipante,
  porcentajesSobrante,
  montoSobrante,
  configGanancia,
}) => {
  const repartoPreview = calcularReparto(montoSobrante, porcentajesSobrante)
  const visibles = participantes.filter((p) => p.activo || seleccionadosIds.includes(p.id))

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-amber-950 uppercase flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-indigo-600" />
          ¿Entre quiénes repartir este vuelto de {formatearMoneda(montoSobrante)}?
        </label>
      </div>
      <p className="text-[10px] text-amber-900/80 leading-tight">
        Por defecto se divide en partes iguales entre socios. Si agregas adicionales (ej. Rosita o Elsa), usan su porcentaje configurado.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {visibles.map((p) => {
          const estaSeleccionado = seleccionadosIds.includes(p.id)
          const itemReparto = repartoPreview.find((r) => r.participante_id === p.id)
          const pctConfig = configGanancia?.detalles.find((d) => d.participante_id === p.id)?.porcentaje
          const esUltimo = estaSeleccionado && seleccionadosIds.length === 1

          return (
            <button
              key={p.id}
              type="button"
              disabled={esUltimo}
              onClick={() => onToggleParticipante(p.id)}
              className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                esUltimo ? 'cursor-not-allowed' : 'cursor-pointer'
              } ${
                estaSeleccionado
                  ? 'bg-white border-indigo-500 ring-2 ring-indigo-500/20 shadow-2xs'
                  : 'bg-white/60 border-amber-200/80 hover:bg-white/90 text-slate-600'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    estaSeleccionado
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  {estaSeleccionado && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{p.nombre}</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {p.es_socio ? 'Socio (partes iguales)' : `${p.rol}${pctConfig ? ` • ${pctConfig}% config.` : ''}`}
                  </p>
                </div>
              </div>

              {estaSeleccionado && itemReparto ? (
                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-indigo-700">
                    {formatearMoneda(itemReparto.monto)}
                  </p>
                  <p className="text-[10px] font-bold text-slate-500">
                    {itemReparto.porcentaje_aplicado}%
                  </p>
                </div>
              ) : (
                <span className="text-[10px] font-semibold text-slate-400 shrink-0">No incluido</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
