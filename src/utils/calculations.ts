import type {
  CicloFlujoCaja,
  ConfigReparto,
  Movimiento,
  Participante,
  PorcentajeDetalle,
  RepartoItem,
} from '../types'

/**
 * Calcula el reparto de un monto según los porcentajes configurados.
 * Aplica la regla: el último participante absorbe la diferencia de centavos por redondeo.
 */
export function calcularReparto(monto: number, porcentajes: PorcentajeDetalle[]): RepartoItem[] {
  if (monto <= 0 || porcentajes.length === 0) return []

  const resultados: RepartoItem[] = []
  let acumulado = 0

  for (let i = 0; i < porcentajes.length; i++) {
    const item = porcentajes[i]
    if (i === porcentajes.length - 1) {
      // El último se lleva la diferencia exacta
      const montoFinal = Number((monto - acumulado).toFixed(2))
      resultados.push({
        participante_id: item.participante_id,
        porcentaje_aplicado: item.porcentaje,
        monto: montoFinal,
      })
    } else {
      const montoCalculado = Number(((monto * item.porcentaje) / 100).toFixed(2))
      acumulado = Number((acumulado + montoCalculado).toFixed(2))
      resultados.push({
        participante_id: item.participante_id,
        porcentaje_aplicado: item.porcentaje,
        monto: montoCalculado,
      })
    }
  }

  return resultados
}

/**
 * Calcula los porcentajes de reparto para el sobrante de una compra.
 * - Los socios seleccionados se dividen en partes iguales el porcentaje restante.
 * - Los participantes adicionales (no socios, ej. Rosita o Elsa) mantienen su porcentaje configurado en ganancia.
 */
export function calcularPorcentajesSobrante(
  participantes: Participante[],
  idsSeleccionados: string[],
  configGanancia?: ConfigReparto
): PorcentajeDetalle[] {
  const seleccionados = participantes.filter((p) => idsSeleccionados.includes(p.id))
  if (seleccionados.length === 0) return []

  const sociosSel = seleccionados.filter((p) => p.es_socio)
  const adicionalesSel = seleccionados.filter((p) => !p.es_socio)

  const mapaPorcentajes = new Map<string, number>()

  if (adicionalesSel.length === 0) {
    // Solo socios: partes iguales
    let acum = 0
    sociosSel.forEach((s, idx) => {
      if (idx === sociosSel.length - 1) {
        mapaPorcentajes.set(s.id, Number((100 - acum).toFixed(2)))
      } else {
        const pct = Number((100 / sociosSel.length).toFixed(2))
        acum = Number((acum + pct).toFixed(2))
        mapaPorcentajes.set(s.id, pct)
      }
    })
  } else {
    // Adicionales usan su porcentaje configurado en ganancia
    let sumaAdicionales = 0
    const pctAdicionales = new Map<string, number>()
    adicionalesSel.forEach((a) => {
      const pct = configGanancia?.detalles.find((d) => d.participante_id === a.id)?.porcentaje ?? 0
      pctAdicionales.set(a.id, pct)
      sumaAdicionales = Number((sumaAdicionales + pct).toFixed(2))
    })

    if (sociosSel.length === 0) {
      // Solo adicionales seleccionados: normalizar a 100%
      if (sumaAdicionales > 0) {
        let acum = 0
        adicionalesSel.forEach((a, idx) => {
          if (idx === adicionalesSel.length - 1) {
            mapaPorcentajes.set(a.id, Number((100 - acum).toFixed(2)))
          } else {
            const pct = Number((((pctAdicionales.get(a.id) || 0) / sumaAdicionales) * 100).toFixed(2))
            acum = Number((acum + pct).toFixed(2))
            mapaPorcentajes.set(a.id, pct)
          }
        })
      } else {
        let acum = 0
        adicionalesSel.forEach((a, idx) => {
          if (idx === adicionalesSel.length - 1) {
            mapaPorcentajes.set(a.id, Number((100 - acum).toFixed(2)))
          } else {
            const pct = Number((100 / adicionalesSel.length).toFixed(2))
            acum = Number((acum + pct).toFixed(2))
            mapaPorcentajes.set(a.id, pct)
          }
        })
      }
    } else if (sumaAdicionales >= 100) {
      // Caso extremo: los adicionales ya suman >= 100%
      let acum = 0
      adicionalesSel.forEach((a, idx) => {
        if (idx === adicionalesSel.length - 1) {
          mapaPorcentajes.set(a.id, Number((100 - acum).toFixed(2)))
        } else {
          const pct = Number((((pctAdicionales.get(a.id) || 0) / sumaAdicionales) * 100).toFixed(2))
          acum = Number((acum + pct).toFixed(2))
          mapaPorcentajes.set(a.id, pct)
        }
      })
      sociosSel.forEach((s) => mapaPorcentajes.set(s.id, 0))
    } else {
      // Asignar su porcentaje configurado a adicionales y repartir el resto en partes iguales entre socios
      adicionalesSel.forEach((a) => {
        mapaPorcentajes.set(a.id, pctAdicionales.get(a.id) || 0)
      })
      const restante = Number((100 - sumaAdicionales).toFixed(2))
      let acumSocios = 0
      sociosSel.forEach((s, idx) => {
        if (idx === sociosSel.length - 1) {
          mapaPorcentajes.set(s.id, Number((restante - acumSocios).toFixed(2)))
        } else {
          const pct = Number((restante / sociosSel.length).toFixed(2))
          acumSocios = Number((acumSocios + pct).toFixed(2))
          mapaPorcentajes.set(s.id, pct)
        }
      })
    }
  }

  return seleccionados.map((p) => ({
    participante_id: p.id,
    porcentaje: mapaPorcentajes.get(p.id) ?? 0,
  }))
}

export interface BalanceMetricas {
  totalGanado: number
  totalGastado: number
  resultadoNeto: number
  saldoCaja: number
  totalAdicionalAportado: number
  totalSobrantesCaja: number
  totalSobrantesRepartidos: number
  totalAportesPendientes: number
}

/**
 * Calcula los totales y saldo según la especificación funcional:
 * Saldo de caja = Ganancias no repartidas - Compras pagadas con caja + Sobrantes devueltos a caja
 * Gasto total = Sum(total_gastado de Comprar)
 * Ganancia bruta = Sum(monto_ganado de Ganar)
 * Resultado neto = Ganancia bruta - Gasto total
 */
export function calcularBalance(movimientos: Movimiento[]): BalanceMetricas {
  let totalGanado = 0
  let totalGastado = 0
  let totalAdicionalAportado = 0
  let totalSobrantesCaja = 0
  let totalSobrantesRepartidos = 0
  let totalAportesPendientes = 0
  let saldoCaja = 0

  // Solo considerar movimientos no anulados
  const activos = movimientos.filter((m) => m.estado === 'REGISTRADO')

  for (const mov of activos) {
    if (mov.tipo === 'GANAR') {
      const ganado = mov.monto_ganado || 0
      totalGanado += ganado

      if (mov.origen_ganancia === 'SOBRANTE_COMPRA') {
        totalSobrantesRepartidos += ganado
      } else {
        // Toda la recaudación ingresa a la caja como fondo operativo para compras
        saldoCaja += ganado
      }
    } else if (mov.tipo === 'COMPRAR') {
      const asignado = mov.monto_asignado || 0
      const adicional = mov.monto_adicional || 0
      const sobrante = mov.monto_sobrante || 0
      const gastadoReal = mov.total_gastado ?? Math.max(0, asignado + adicional - sobrante)

      totalGastado += gastadoReal
      totalAdicionalAportado += adicional

      // El monto total cuando falta dinero afecta la caja (ej. 210 asignado + 40 extra = 250)
      if (adicional > 0) {
        saldoCaja -= gastadoReal
      } else {
        saldoCaja -= asignado
        if (mov.destino_sobrante === 'CAJA') {
          saldoCaja += sobrante
        }
      }

      if (mov.destino_sobrante === 'CAJA') {
        totalSobrantesCaja += sobrante
      }

      if (mov.aportes_adicionales && mov.aportes_adicionales.length > 0) {
        for (const ap of mov.aportes_adicionales) {
          if (ap.estado === 'PENDIENTE') {
            totalAportesPendientes += ap.monto
          }
        }
      } else if (adicional > 0 && !mov.aporte_devuelto) {
        totalAportesPendientes += adicional
      }
    }
  }

  return {
    totalGanado: Number(totalGanado.toFixed(2)),
    totalGastado: Number(totalGastado.toFixed(2)),
    resultadoNeto: Number((totalGanado - totalGastado).toFixed(2)),
    saldoCaja: Number(saldoCaja.toFixed(2)),
    totalAdicionalAportado: Number(totalAdicionalAportado.toFixed(2)),
    totalSobrantesCaja: Number(totalSobrantesCaja.toFixed(2)),
    totalSobrantesRepartidos: Number(totalSobrantesRepartidos.toFixed(2)),
    totalAportesPendientes: Number(totalAportesPendientes.toFixed(2)),
  }
}

export function formatearMoneda(monto: number): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(monto)
    .replace('PEN', 'S/')
}

export interface FlujoCicloResultado {
  movimientosIncluidos: Movimiento[]
  totalInvertido: number
  totalRecaudado: number
  flujoNeto: number
  porcentajeRecuperacion: number
  recuperado: boolean
  faltanteRecuperar: number
  gananciaNetaRecuperada: number
  aportesPendientes: number
  cantidadCompras: number
  cantidadGanancias: number
}

/**
 * Ordena movimientos activos cronológicamente (fecha, creado_el, id) y devuelve
 * los que pertenecen a un CicloFlujoCaja (soporta ciclos traslapados, pasados y en curso).
 */
export function obtenerMovimientosDeCicloFlujo(
  ciclo: CicloFlujoCaja,
  movimientos: Movimiento[]
): Movimiento[] {
  const ordenados = movimientos
    .filter((m) => m.estado === 'REGISTRADO')
    .sort((a, b) => {
      const cmpFecha = a.fecha.localeCompare(b.fecha)
      if (cmpFecha !== 0) return cmpFecha
      const cmpCreado = (a.creado_el || '').localeCompare(b.creado_el || '')
      if (cmpCreado !== 0) return cmpCreado
      return a.id.localeCompare(b.id)
    })

  if (ordenados.length === 0) return []

  const startIdx = ordenados.findIndex((m) => m.id === ciclo.movimiento_inicio_id)
  const endIdx = ciclo.movimiento_fin_id
    ? ordenados.findIndex((m) => m.id === ciclo.movimiento_fin_id)
    : -1

  // Caso ideal: el movimiento inicial existe en los movimientos activos
  if (startIdx >= 0) {
    if (ciclo.estado === 'CERRADO' && endIdx >= 0) {
      const desde = Math.min(startIdx, endIdx)
      const hasta = Math.max(startIdx, endIdx)
      return ordenados.slice(desde, hasta + 1)
    }

    if (ciclo.estado === 'CERRADO' && ciclo.fecha_fin) {
      return ordenados.slice(startIdx).filter((m) => m.fecha <= ciclo.fecha_fin!)
    }

    // ACTIVO ("Hasta hoy"): todos los movimientos desde el movimiento inicial en adelante
    return ordenados.slice(startIdx)
  }

  // Fallback si el movimiento inicial fue anulado posteriormente: usar rango de fechas
  return ordenados.filter((m) => {
    if (m.fecha < ciclo.fecha_inicio) return false
    if (ciclo.estado === 'CERRADO' && ciclo.fecha_fin && m.fecha > ciclo.fecha_fin) {
      return false
    }
    return true
  })
}

/**
 * Calcula las métricas de flujo de caja (inversión vs recuperación) de un CicloFlujoCaja.
 */
export function calcularFlujoCiclo(
  ciclo: CicloFlujoCaja,
  movimientos: Movimiento[]
): FlujoCicloResultado {
  const incluidos = obtenerMovimientosDeCicloFlujo(ciclo, movimientos)
  const balance = calcularBalance(incluidos)

  const totalInvertido = balance.totalGastado
  const totalRecaudado = balance.totalGanado
  const flujoNeto = Number((totalRecaudado - totalInvertido).toFixed(2))
  const porcentajeRecuperacion =
    totalInvertido > 0
      ? Number(((totalRecaudado / totalInvertido) * 100).toFixed(1))
      : totalRecaudado > 0
      ? 100
      : 0

  return {
    movimientosIncluidos: incluidos,
    totalInvertido,
    totalRecaudado,
    flujoNeto,
    porcentajeRecuperacion,
    recuperado: totalInvertido > 0 ? totalRecaudado >= totalInvertido : totalRecaudado > 0,
    faltanteRecuperar: Number(Math.max(0, totalInvertido - totalRecaudado).toFixed(2)),
    gananciaNetaRecuperada: Number(Math.max(0, totalRecaudado - totalInvertido).toFixed(2)),
    aportesPendientes: balance.totalAportesPendientes,
    cantidadCompras: incluidos.filter((m) => m.tipo === 'COMPRAR').length,
    cantidadGanancias: incluidos.filter((m) => m.tipo === 'GANAR').length,
  }
}

export interface DetalleSocioCiclo {
  participante_id: string
  nombre: string
  rol: string
  es_socio: boolean
  porcentaje_ganancia: number
  recaudado_asignado: number
  utilidad_neta_ciclo: number
  aporte_extra: number
  aporte_pendiente: number
  aporte_devuelto: number
}

/**
 * Calcula el detalle financiero por cada participante/socio dentro de un CicloFlujoCaja:
 * - Reparto acumulado de las recaudaciones (GANAR) del ciclo
 * - Utilidad neta proporcional sobre el Flujo Neto del ciclo (cuando flujoNeto > 0)
 * - Aportes adicionales puestos de bolsillo en compras (COMPRAR) del ciclo (devueltos vs pendientes)
 */
export function calcularDetalleSociosCiclo(
  flujo: FlujoCicloResultado,
  participantes: Participante[],
  porcentajesVigentes: PorcentajeDetalle[]
): DetalleSocioCiclo[] {
  const repartoNeto =
    flujo.flujoNeto > 0 && porcentajesVigentes.length > 0
      ? calcularReparto(flujo.flujoNeto, porcentajesVigentes)
      : []

  const recaudadoMap = new Map<string, number>()
  const aporteMap = new Map<string, number>()
  const pendienteMap = new Map<string, number>()
  const devueltoMap = new Map<string, number>()

  for (const mov of flujo.movimientosIncluidos) {
    if (mov.tipo === 'GANAR' && mov.reparto) {
      for (const rep of mov.reparto) {
        recaudadoMap.set(
          rep.participante_id,
          Number(((recaudadoMap.get(rep.participante_id) || 0) + rep.monto).toFixed(2))
        )
      }
    } else if (mov.tipo === 'COMPRAR') {
      if (mov.aportes_adicionales && mov.aportes_adicionales.length > 0) {
        for (const ap of mov.aportes_adicionales) {
          aporteMap.set(
            ap.participante_id,
            Number(((aporteMap.get(ap.participante_id) || 0) + ap.monto).toFixed(2))
          )
          if (ap.estado === 'DEVUELTO') {
            devueltoMap.set(
              ap.participante_id,
              Number(((devueltoMap.get(ap.participante_id) || 0) + ap.monto).toFixed(2))
            )
          } else {
            pendienteMap.set(
              ap.participante_id,
              Number(((pendienteMap.get(ap.participante_id) || 0) + ap.monto).toFixed(2))
            )
          }
        }
      } else if ((mov.monto_adicional || 0) > 0 && mov.quien_aporto_adicional) {
        const pid = mov.quien_aporto_adicional
        const mExtra = mov.monto_adicional || 0
        aporteMap.set(pid, Number(((aporteMap.get(pid) || 0) + mExtra).toFixed(2)))
        if (mov.aporte_devuelto) {
          devueltoMap.set(pid, Number(((devueltoMap.get(pid) || 0) + mExtra).toFixed(2)))
        } else {
          pendienteMap.set(pid, Number(((pendienteMap.get(pid) || 0) + mExtra).toFixed(2)))
        }
      }
    }
  }

  return participantes
    .filter((p) => p.activo || (recaudadoMap.get(p.id) || 0) > 0 || (aporteMap.get(p.id) || 0) > 0)
    .map((p) => {
      const pct = porcentajesVigentes.find((d) => d.participante_id === p.id)?.porcentaje || 0
      const netoItem = repartoNeto.find((r) => r.participante_id === p.id)
      return {
        participante_id: p.id,
        nombre: p.nombre,
        rol: p.rol,
        es_socio: p.es_socio,
        porcentaje_ganancia: pct,
        recaudado_asignado: recaudadoMap.get(p.id) || 0,
        utilidad_neta_ciclo: netoItem ? netoItem.monto : 0,
        aporte_extra: aporteMap.get(p.id) || 0,
        aporte_pendiente: pendienteMap.get(p.id) || 0,
        aporte_devuelto: devueltoMap.get(p.id) || 0,
      }
    })
}
