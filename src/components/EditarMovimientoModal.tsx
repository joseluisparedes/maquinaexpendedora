import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  X,
  TrendingUp,
  ShoppingBag,
  Calendar,
  Save,
  Camera,
  Upload,
  CheckCircle2,
  Coins,
  Store,
  Receipt,
  FileText,
  Plus,
  Trash2,
  Calculator,
  Users,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react'
import type {
  Movimiento,
  Participante,
  DesgloseCompraLugar,
  ConfigReparto,
  AporteAdicional,
} from '../types'
import { calcularReparto, formatearMoneda } from '../utils/calculations'
import { comprimirImagen } from '../utils/imageHelper'

interface EditarMovimientoModalProps {
  movimiento: Movimiento | null
  isOpen: boolean
  onClose: () => void
  participantes: Participante[]
  configs?: ConfigReparto[]
  onGuardarEdicion: (movimientoActualizado: Movimiento) => void
}

type ResultadoCompra = 'EXACTO' | 'SOBRANTE' | 'ADICIONAL'

export const EditarMovimientoModal: React.FC<EditarMovimientoModalProps> = ({
  movimiento,
  isOpen,
  onClose,
  participantes,
  configs = [],
  onGuardarEdicion,
}) => {
  const [tipo, setTipo] = useState<'GANAR' | 'COMPRAR'>('GANAR')
  const [fecha, setFecha] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [registradoPor, setRegistradoPor] = useState('')

  // Campos para GANAR
  const [montoGanado, setMontoGanado] = useState<number | ''>('')
  const [origenGanancia, setOrigenGanancia] = useState<'RECAUDACION' | 'SOBRANTE_COMPRA'>('RECAUDACION')
  const [usarPorcentajesVigentes, setUsarPorcentajesVigentes] = useState(false)
  const [periodoDesde, setPeriodoDesde] = useState('')
  const [periodoHasta, setPeriodoHasta] = useState('')

  // Campos para COMPRAR (con la misma lógica intuitiva que RegistrarMovimientoModal)
  const [montoAsignado, setMontoAsignado] = useState<number | ''>('')
  const [totalBoletaGasto, setTotalBoletaGasto] = useState<number | ''>('')
  const [resultadoCompra, setResultadoCompra] = useState<ResultadoCompra>('EXACTO')
  const [montoAdicional, setMontoAdicional] = useState<number | ''>('')
  const [quienAportoAdicional, setQuienAportoAdicional] = useState<string>('')
  const [montoSobrante, setMontoSobrante] = useState<number | ''>('')
  const [destinoSobrante, setDestinoSobrante] = useState<'CAJA' | 'REPARTO'>('CAJA')
  const [proveedor, setProveedor] = useState('')
  const [comprobantes, setComprobantes] = useState<string[]>([])
  const [cargandoFoto, setCargandoFoto] = useState(false)

  // Desglose de compras por tienda / lugar (Makro, Mercado, etc.)
  const [mostrarDesgloseLugares, setMostrarDesgloseLugares] = useState(false)
  const [desgloseLugares, setDesgloseLugares] = useState<DesgloseCompraLugar[]>([])

  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  // Cargar datos cuando se abre el modal
  useEffect(() => {
    if (movimiento) {
      setTipo(movimiento.tipo)
      setFecha(movimiento.fecha)
      setDescripcion(movimiento.descripcion || '')
      setRegistradoPor(movimiento.registrado_por)

      const fotos =
        movimiento.comprobantes && movimiento.comprobantes.length > 0
          ? [...movimiento.comprobantes]
          : movimiento.comprobante_url
          ? [movimiento.comprobante_url]
          : []
      setComprobantes(fotos)

      if (movimiento.tipo === 'GANAR') {
        setMontoGanado(movimiento.monto_ganado ?? '')
        setOrigenGanancia(movimiento.origen_ganancia || 'RECAUDACION')
        setUsarPorcentajesVigentes(
          !(movimiento.snapshot_porcentajes && movimiento.snapshot_porcentajes.length > 0)
        )
        setPeriodoDesde(movimiento.periodo_desde || '')
        setPeriodoHasta(movimiento.periodo_hasta || '')

        // Limpiar valores de compra por si se cambia de tipo
        setMontoAsignado('')
        setTotalBoletaGasto('')
        setResultadoCompra('EXACTO')
        setMontoAdicional('')
        setMontoSobrante('')
        setQuienAportoAdicional(participantes[0]?.id || '')
        setDestinoSobrante('CAJA')
        setProveedor('')
        setDesgloseLugares([])
        setMostrarDesgloseLugares(false)
      } else {
        const asignado = movimiento.monto_asignado ?? 0
        const adicional = movimiento.monto_adicional ?? 0
        const sobrante = movimiento.monto_sobrante ?? 0
        const total = movimiento.total_gastado ?? Math.max(0, Number((asignado + adicional - sobrante).toFixed(2)))

        setMontoAsignado(asignado)
        setTotalBoletaGasto(total)
        setProveedor(movimiento.proveedor || '')
        setQuienAportoAdicional(movimiento.quien_aporto_adicional || participantes[0]?.id || '')
        setDestinoSobrante(movimiento.destino_sobrante === 'REPARTO' ? 'REPARTO' : 'CAJA')

        if (adicional > 0) {
          setResultadoCompra('ADICIONAL')
          setMontoAdicional(adicional)
          setMontoSobrante('')
        } else if (sobrante > 0) {
          setResultadoCompra('SOBRANTE')
          setMontoSobrante(sobrante)
          setMontoAdicional('')
        } else {
          setResultadoCompra('EXACTO')
          setMontoAdicional('')
          setMontoSobrante('')
        }

        // Cargar desglose de lugares si existía o inicializarlo si hay proveedores
        if (movimiento.desglose_lugares && movimiento.desglose_lugares.length > 0) {
          setDesgloseLugares(movimiento.desglose_lugares)
          setMostrarDesgloseLugares(true)
        } else if (movimiento.proveedores && movimiento.proveedores.length > 1) {
          setDesgloseLugares(
            movimiento.proveedores.map((p, idx) => ({
              id: 'lugar-' + idx,
              lugar: p,
              monto: 0,
            }))
          )
          setMostrarDesgloseLugares(true)
        } else {
          setDesgloseLugares([])
          setMostrarDesgloseLugares(false)
        }

        // Inicializar valores de ganancia por si se cambia de tipo
        setMontoGanado('')
        setOrigenGanancia('RECAUDACION')
        setUsarPorcentajesVigentes(true)
        setPeriodoDesde('')
        setPeriodoHasta('')
      }
    }
  }, [movimiento, isOpen, participantes])

  // Recalcular diferencia automática al cambiar total o caja
  const recalcularDiferencia = (total: number | '', caja: number | '') => {
    if (total === '' || isNaN(total as number) || (total as number) < 0) {
      setResultadoCompra('EXACTO')
      setMontoAdicional('')
      setMontoSobrante('')
      return
    }

    const gasto = Number(total)
    const cajaVal = caja === '' ? 0 : Math.max(0, Number(caja))
    const diferencia = Number((gasto - cajaVal).toFixed(2))

    if (diferencia > 0) {
      setResultadoCompra('ADICIONAL')
      setMontoAdicional(diferencia)
      setMontoSobrante('')
    } else if (diferencia < 0) {
      setResultadoCompra('SOBRANTE')
      setMontoSobrante(Math.abs(diferencia))
      setMontoAdicional('')
    } else {
      setResultadoCompra('EXACTO')
      setMontoSobrante('')
      setMontoAdicional('')
    }
  }

  // Manejador del cambio en "Total gastado" (Paso 2)
  const handleTotalGastoChange = (nuevoTotal: number | '') => {
    setTotalBoletaGasto(nuevoTotal)
    recalcularDiferencia(nuevoTotal, montoAsignado)
  }

  // Si cambia lo que sacó de caja (Paso 1)
  const handleMontoAsignadoChange = (nuevoCaja: number | '') => {
    setMontoAsignado(nuevoCaja)
    recalcularDiferencia(totalBoletaGasto, nuevoCaja)
  }

  // Métodos para gestionar el desglose de lugares
  const agregarLugarDesglose = (nombreSugerido: string = '') => {
    const nuevo: DesgloseCompraLugar = {
      id: 'lugar-' + Date.now() + Math.random().toString(36).substring(2, 5),
      lugar: nombreSugerido,
      monto: 0,
    }
    setDesgloseLugares((prev) => [...prev, nuevo])
    setMostrarDesgloseLugares(true)
  }

  const actualizarLugarDesglose = (
    id: string,
    campo: keyof DesgloseCompraLugar,
    valor: string | number
  ) => {
    setDesgloseLugares((prev) => {
      const actualizados = prev.map((item) => {
        if (item.id === id) {
          return { ...item, [campo]: valor }
        }
        return item
      })

      // Si se actualizó el monto de una tienda, recalculamos el total de la compra automáticamente
      if (campo === 'monto') {
        const suma = Number(
          actualizados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0).toFixed(2)
        )
        if (suma > 0) {
          setTotalBoletaGasto(suma)
          recalcularDiferencia(suma, montoAsignado)
        }
      }

      // Actualizar el campo texto de proveedor consolidando los lugares
      const nombres = actualizados
        .map((a) => a.lugar.trim())
        .filter(Boolean)
      if (nombres.length > 0) {
        setProveedor(nombres.join(', '))
      }

      return actualizados
    })
  }

  const eliminarLugarDesglose = (id: string) => {
    setDesgloseLugares((prev) => {
      const filtrados = prev.filter((item) => item.id !== id)
      if (filtrados.length === 0) {
        setMostrarDesgloseLugares(false)
      } else {
        const suma = Number(
          filtrados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0).toFixed(2)
        )
        if (suma > 0) {
          setTotalBoletaGasto(suma)
          recalcularDiferencia(suma, montoAsignado)
        }
        const nombres = filtrados.map((a) => a.lugar.trim()).filter(Boolean)
        setProveedor(nombres.join(', '))
      }
      return filtrados
    })
  }

  const sumaLugares = useMemo(() => {
    return Number(
      desgloseLugares.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0).toFixed(2)
    )
  }, [desgloseLugares])

  const valorAsignado = typeof montoAsignado === 'number' ? Math.max(0, montoAsignado) : 0
  const valorAdicional =
    resultadoCompra === 'ADICIONAL' && typeof montoAdicional === 'number'
      ? Math.max(0, montoAdicional)
      : 0
  const valorSobrante =
    resultadoCompra === 'SOBRANTE' && typeof montoSobrante === 'number'
      ? Math.max(0, montoSobrante)
      : 0

  const totalGastadoReal = useMemo(() => {
    return Math.max(0, Number((valorAsignado + valorAdicional - valorSobrante).toFixed(2)))
  }, [valorAsignado, valorAdicional, valorSobrante])

  const errorSobrante = useMemo(() => {
    if (resultadoCompra === 'SOBRANTE' && valorSobrante > valorAsignado) {
      return `El vuelto (S/ ${valorSobrante.toFixed(2)}) no puede ser mayor que el dinero sacado de la caja (S/ ${valorAsignado.toFixed(2)})`
    }
    return null
  }, [resultadoCompra, valorSobrante, valorAsignado])

  const socioAportante = useMemo(() => {
    const p = participantes.find((part) => part.id === quienAportoAdicional)
    return p ? p.nombre : 'Socio'
  }, [participantes, quienAportoAdicional])

  // Configuración vigente según el origen de ganancia
  const configVigenteGanar = useMemo(() => {
    const cfgGan = configs.find((c) => c.tipo === 'ganancia')
    const cfgSob = configs.find((c) => c.tipo === 'sobrante')
    return origenGanancia === 'SOBRANTE_COMPRA' ? cfgSob || cfgGan : cfgGan
  }, [configs, origenGanancia])

  const tieneSnapshotOriginal = Boolean(
    movimiento &&
      movimiento.tipo === 'GANAR' &&
      (movimiento.origen_ganancia || 'RECAUDACION') === origenGanancia &&
      movimiento.snapshot_porcentajes &&
      movimiento.snapshot_porcentajes.length > 0
  )

  const porcentajesAplicables = useMemo(() => {
    if (!usarPorcentajesVigentes && tieneSnapshotOriginal && movimiento?.snapshot_porcentajes) {
      return movimiento.snapshot_porcentajes
    }
    if (configVigenteGanar?.detalles && configVigenteGanar.detalles.length > 0) {
      return configVigenteGanar.detalles
    }
    return movimiento?.snapshot_porcentajes || []
  }, [usarPorcentajesVigentes, tieneSnapshotOriginal, movimiento, configVigenteGanar])

  const repartoRecalculado = useMemo(() => {
    const monto = typeof montoGanado === 'number' ? montoGanado : 0
    if (monto <= 0 || porcentajesAplicables.length === 0) return []
    return calcularReparto(monto, porcentajesAplicables)
  }, [montoGanado, porcentajesAplicables])

  const handleCambiarTipo = (nuevoTipo: 'GANAR' | 'COMPRAR') => {
    if (nuevoTipo === tipo) return
    setTipo(nuevoTipo)

    if (nuevoTipo === 'COMPRAR') {
      // Pre-llenar monto si venía de GANAR y aún no hay monto en COMPRAR
      const montoPrevio = typeof montoGanado === 'number' && montoGanado > 0 ? montoGanado : 0
      if (montoPrevio > 0 && totalBoletaGasto === '' && (montoAsignado === '' || montoAsignado === 0)) {
        setMontoAsignado(montoPrevio)
        setTotalBoletaGasto(montoPrevio)
        setResultadoCompra('EXACTO')
        setMontoAdicional('')
        setMontoSobrante('')
      }
      if (!quienAportoAdicional && participantes[0]?.id) {
        setQuienAportoAdicional(participantes[0].id)
      }
    } else {
      // Pre-llenar monto ganado si venía de COMPRAR y aún no hay montoGanado
      if (montoGanado === '') {
        const montoPrevio = totalGastadoReal > 0 ? totalGastadoReal : valorAsignado
        if (montoPrevio > 0) {
          setMontoGanado(montoPrevio)
        }
      }
    }
  }

  const handleProcesarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setCargandoFoto(true)
    try {
      const nuevasFotos: string[] = []
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        if (file.type.startsWith('image/')) {
          const base64 = await comprimirImagen(file)
          nuevasFotos.push(base64)
        }
      }
      setComprobantes((prev) => [...prev, ...nuevasFotos])
    } catch {
      alert('Ocurrió un error al procesar las imágenes.')
    } finally {
      setCargandoFoto(false)
      e.target.value = ''
    }
  }

  const handleEliminarFoto = (idx: number) => {
    setComprobantes((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!movimiento) return

    if (tipo === 'GANAR') {
      const ganado = typeof montoGanado === 'number' ? montoGanado : 0
      if (ganado <= 0) {
        alert('Por favor ingresa un monto válido mayor a 0.')
        return
      }

      const actualizado: Movimiento = {
        ...movimiento,
        tipo: 'GANAR',
        fecha,
        descripcion:
          descripcion.trim() ||
          (origenGanancia === 'SOBRANTE_COMPRA'
            ? 'Distribución de sobrante'
            : 'Recaudación de máquina expendedora'),
        registrado_por: registradoPor,
        monto_ganado: ganado,
        origen_ganancia: origenGanancia,
        snapshot_porcentajes: porcentajesAplicables,
        reparto: repartoRecalculado,
        periodo_desde: periodoDesde || undefined,
        periodo_hasta: periodoHasta || undefined,
        comprobante_url: comprobantes.length > 0 ? comprobantes[0] : undefined,
        comprobantes: comprobantes.length > 0 ? comprobantes : undefined,
        // Limpiar campos exclusivos de COMPRAR
        monto_asignado: undefined,
        monto_adicional: undefined,
        monto_sobrante: undefined,
        total_gastado: undefined,
        proveedor: undefined,
        proveedores: undefined,
        desglose_lugares: undefined,
        destino_sobrante: undefined,
        quien_aporto_adicional: undefined,
        aportes_adicionales: undefined,
        deudas_socios: undefined,
        aporte_devuelto: undefined,
        fecha_devolucion_aporte: undefined,
        devuelto_por: undefined,
      }

      onGuardarEdicion(actualizado)
      onClose()
    } else {
      if (errorSobrante) {
        alert(errorSobrante)
        return
      }

      if (valorAsignado <= 0 && valorAdicional <= 0 && totalGastadoReal <= 0) {
        alert('Debes ingresar un monto válido para la compra.')
        return
      }

      if (resultadoCompra === 'ADICIONAL' && valorAdicional > 0 && !quienAportoAdicional) {
        alert('Por favor selecciona quién aportó el dinero extra.')
        return
      }

      // Preparar proveedores consolidados
      const lugaresFiltrados = desgloseLugares.filter((l) => l.lugar.trim() && l.monto > 0)
      let proveedorFinal = proveedor.trim()
      let proveedoresArray: string[] = []

      if (lugaresFiltrados.length > 0) {
        proveedoresArray = lugaresFiltrados.map((l) => l.lugar.trim())
        proveedorFinal = proveedoresArray.join(', ')
      } else if (proveedorFinal) {
        proveedoresArray = proveedorFinal.split(',').map((p) => p.trim()).filter(Boolean)
      }

      const adicionalFinal = resultadoCompra === 'ADICIONAL' ? valorAdicional : 0
      const sobranteFinal = resultadoCompra === 'SOBRANTE' ? valorSobrante : 0

      // Recalcular aportes_adicionales manteniendo estado de devolución solo si no cambió el aportante ni el monto
      let nuevosAportes: AporteAdicional[] | undefined = undefined
      const aportePrevio = movimiento.aportes_adicionales?.[0]
      const mismoAporte =
        movimiento.tipo === 'COMPRAR' &&
        (movimiento.monto_adicional ?? 0) === adicionalFinal &&
        movimiento.quien_aporto_adicional === quienAportoAdicional

      if (adicionalFinal > 0) {
        if (mismoAporte && aportePrevio) {
          nuevosAportes = [aportePrevio]
        } else {
          nuevosAportes = [
            {
              id: aportePrevio?.id || `ap-${movimiento.id}`,
              participante_id: quienAportoAdicional,
              monto: adicionalFinal,
              estado: 'PENDIENTE',
            },
          ]
        }
      }

      // Si cambió el monto adicional o quién aportó, limpiar deudas_socios para que se recalculen
      const nuevasDeudas =
        adicionalFinal <= 0
          ? []
          : mismoAporte
          ? movimiento.deudas_socios
          : undefined

      const actualizado: Movimiento = {
        ...movimiento,
        tipo: 'COMPRAR',
        fecha,
        descripcion: descripcion.trim() || 'Compra de mercadería',
        registrado_por: registradoPor,
        proveedor: proveedorFinal || undefined,
        proveedores: proveedoresArray.length > 0 ? proveedoresArray : undefined,
        desglose_lugares: lugaresFiltrados.length > 0 ? lugaresFiltrados : undefined,
        monto_asignado: valorAsignado,
        monto_adicional: adicionalFinal,
        quien_aporto_adicional: adicionalFinal > 0 ? quienAportoAdicional : undefined,
        aportes_adicionales: nuevosAportes,
        deudas_socios: nuevasDeudas,
        aporte_devuelto: mismoAporte ? movimiento.aporte_devuelto : undefined,
        fecha_devolucion_aporte: mismoAporte ? movimiento.fecha_devolucion_aporte : undefined,
        devuelto_por: mismoAporte ? movimiento.devuelto_por : undefined,
        monto_sobrante: sobranteFinal,
        destino_sobrante: sobranteFinal > 0 ? destinoSobrante : 'NINGUNO',
        total_gastado: totalGastadoReal,
        comprobante_url: comprobantes.length > 0 ? comprobantes[0] : undefined,
        comprobantes: comprobantes.length > 0 ? comprobantes : undefined,
        // Limpiar campos exclusivos de GANAR
        monto_ganado: undefined,
        periodo_desde: undefined,
        periodo_hasta: undefined,
        origen_ganancia: undefined,
        reparto: undefined,
        snapshot_porcentajes: undefined,
      }

      onGuardarEdicion(actualizado)
      onClose()
    }
  }

  if (!isOpen || !movimiento) return null

  const esGanar = tipo === 'GANAR'

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-t-[32px] sm:rounded-3xl shadow-2xl border-t sm:border border-slate-200 max-w-xl w-full max-h-[92dvh] sm:max-h-[90vh] flex flex-col pb-safe overflow-hidden animate-in slide-in-from-bottom duration-200 sm:animate-in sm:zoom-in-95">
        {/* Handle visual móvil */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2 mb-1 sm:hidden shrink-0" />

        {/* Cabecera */}
        <div className="px-5 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white">
              {esGanar ? (
                <TrendingUp className="w-5 h-5 text-emerald-400" />
              ) : (
                <ShoppingBag className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                Editar Movimiento {movimiento.codigo}
              </h3>
              <p className="text-[11px] text-indigo-200">
                {esGanar ? 'Recaudación (Ganar)' : 'Compra de Mercadería (Comprar)'} • Ajuste de valores
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Selector de Tipo de Movimiento (Edición Total) */}
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 text-[11px]">
                <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
                Tipo de Movimiento:
              </label>
              {tipo !== movimiento.tipo && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                  Cambiado de {movimiento.tipo} a {tipo}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCambiarTipo('GANAR')}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-center gap-2 ${
                  esGanar
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 shadow-2xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    esGanar ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-extrabold text-xs leading-tight">Ganancia / Reparto</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Recaudación o distribución</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleCambiarTipo('COMPRAR')}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-center gap-2 ${
                  !esGanar
                    ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20 text-amber-950 shadow-2xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    !esGanar ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-extrabold text-xs leading-tight">Compra / Abastecimiento</p>
                  <p className="text-[10px] text-slate-500 leading-tight">Gasto de mercadería</p>
                </div>
              </button>
            </div>
          </div>

          {/* Fecha y Registrado Por */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1 text-[11px]">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                Fecha:
              </label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px]">
                Registrado por:
              </label>
              <select
                value={registradoPor}
                onChange={(e) => setRegistradoPor(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-xs"
              >
                {participantes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.rol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ======================================================== */}
          {/* CASO GANAR */}
          {/* ======================================================== */}
          {esGanar && (
            <div className="space-y-3 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-200">
              {/* Origen / Modalidad de Ganancia */}
              <div>
                <label className="block font-bold text-emerald-950 uppercase tracking-wider mb-1.5 text-[11px]">
                  Modalidad / Origen:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrigenGanancia('RECAUDACION')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      origenGanancia === 'RECAUDACION'
                        ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20 font-bold text-emerald-950 shadow-2xs'
                        : 'bg-white/60 border-emerald-200/80 text-slate-600'
                    }`}
                  >
                    <p className="font-bold text-[11px]">💰 Recaudación (Ganancia)</p>
                    <p className="text-[10px] text-slate-500 leading-tight">
                      Ingresa a caja y reparte según regla de ganancias
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrigenGanancia('SOBRANTE_COMPRA')}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                      origenGanancia === 'SOBRANTE_COMPRA'
                        ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20 font-bold text-emerald-950 shadow-2xs'
                        : 'bg-white/60 border-emerald-200/80 text-slate-600'
                    }`}
                  >
                    <p className="font-bold text-[11px]">🤝 Distribución Directa</p>
                    <p className="text-[10px] text-slate-500 leading-tight">
                      Reparto de sobrante según regla de sobrantes
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-emerald-950 uppercase tracking-wider mb-1 text-[11px]">
                  {origenGanancia === 'SOBRANTE_COMPRA'
                    ? 'Monto a Distribuir (S/):'
                    : 'Monto Recaudado (S/):'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 font-black text-lg">
                    S/
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={montoGanado}
                    onChange={(e) =>
                      setMontoGanado(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    className="w-full pl-11 pr-3 py-2.5 bg-white border border-emerald-300 rounded-xl font-black text-emerald-950 text-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">
                    Periodo Desde:
                  </label>
                  <input
                    type="date"
                    value={periodoDesde}
                    onChange={(e) => setPeriodoDesde(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">
                    Periodo Hasta:
                  </label>
                  <input
                    type="date"
                    value={periodoHasta}
                    onChange={(e) => setPeriodoHasta(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Previsualización en vivo del reparto recalculado */}
              <div className="p-3 bg-white rounded-xl border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-emerald-900 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-emerald-600" />
                    Recálculo automático de distribución:
                  </span>
                  {tieneSnapshotOriginal && configVigenteGanar && (
                    <button
                      type="button"
                      onClick={() => setUsarPorcentajesVigentes((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {usarPorcentajesVigentes
                        ? 'Usar porcentajes originales'
                        : 'Aplicar porcentajes vigentes'}
                    </button>
                  )}
                </div>

                {repartoRecalculado.length > 0 ? (
                  <div className="space-y-1.5">
                    {repartoRecalculado.map((rep) => {
                      const part = participantes.find((p) => p.id === rep.participante_id)
                      return (
                        <div
                          key={rep.participante_id}
                          className="flex items-center justify-between text-xs py-1 px-2.5 rounded-lg bg-emerald-50/60 border border-emerald-100"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">
                              {part?.nombre || rep.participante_id}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              {rep.porcentaje_aplicado}%
                            </span>
                          </div>
                          <span className="font-black text-emerald-700">
                            {formatearMoneda(rep.monto)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">
                    Ingresa un monto mayor a 0 para calcular la distribución entre participantes.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* CASO COMPRAR (FORMATO IDÉNTICO AL MODAL DE REGISTRO) */}
          {/* ======================================================== */}
          {!esGanar && (
            <div className="space-y-4">
              {/* PASO 1: Dinero Retirado de Caja */}
              <div className="bg-white p-4 rounded-2xl border-2 border-slate-200 focus-within:border-amber-500 transition-colors shadow-2xs">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div>
                    <label className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-black">
                        1
                      </span>
                      ¿Cuánto dinero sacaste de la Caja? *
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Efectivo llevado de la máquina para pagar (si pagaste 100% de tu bolsillo, pon 0).
                    </p>
                  </div>
                </div>

                <div className="relative mt-2">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-black text-lg">
                    S/
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={montoAsignado}
                    onChange={(e) =>
                      handleMontoAsignadoChange(e.target.value ? parseFloat(e.target.value) : '')
                    }
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-lg font-black text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                {/* Atajos sugeridos */}
                <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase shrink-0">
                    Sugeridos:
                  </span>
                  {[50, 100, 150, 190.2, 200, 300].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMontoAsignadoChange(m)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-100 text-[11px] font-bold text-slate-600 hover:text-amber-800 transition-colors shrink-0 cursor-pointer"
                    >
                      S/ {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* PASO 2: Total Gastado en la Compra (Cálculo Automático) */}
              <div className="bg-white p-4 rounded-2xl border-2 border-slate-200 focus-within:border-amber-500 transition-colors shadow-2xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <label className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-black">
                        2
                      </span>
                      ¿Cuánto fue el total gastado en la compra? *
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Ingresa el monto total de la boleta o desglose por lugares (ej: Makro y Mercado).
                    </p>
                  </div>

                  {/* Botón para alternar desglose por lugares / tiendas */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!mostrarDesgloseLugares && desgloseLugares.length === 0) {
                        setDesgloseLugares([
                          { id: 'l1', lugar: 'Makro', monto: valorAsignado > 0 ? valorAsignado : 0 },
                          { id: 'l2', lugar: 'Mercado', monto: valorAdicional > 0 ? valorAdicional : 0 },
                        ])
                      }
                      setMostrarDesgloseLugares(!mostrarDesgloseLugares)
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                      mostrarDesgloseLugares
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5 text-amber-600" />
                    <span>{mostrarDesgloseLugares ? 'Ocultar Desglose' : '+ Desglosar por Lugar/Tienda'}</span>
                  </button>
                </div>

                {/* Sub-sección Desglose por Lugares / Tiendas (Makro, Mercado, etc.) */}
                {mostrarDesgloseLugares && (
                  <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-amber-950 uppercase tracking-wide flex items-center gap-1">
                        <Calculator className="w-3.5 h-3.5 text-amber-700" />
                        Desglose de compras por tienda / lugar:
                      </span>
                      <span className="text-[10px] text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                        Suma: S/ {sumaLugares.toFixed(2)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {desgloseLugares.map((item) => (
                        <div key={item.id} className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Lugar (ej: Makro, Mercado)..."
                            value={item.lugar}
                            onChange={(e) => actualizarLugarDesglose(item.id, 'lugar', e.target.value)}
                            className="flex-1 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-bold text-slate-800"
                          />
                          <div className="relative w-32 shrink-0">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                              S/
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              placeholder="0.00"
                              value={item.monto || ''}
                              onChange={(e) =>
                                actualizarLugarDesglose(
                                  item.id,
                                  'monto',
                                  e.target.value ? parseFloat(e.target.value) : 0
                                )
                              }
                              className="w-full pl-8 pr-2 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-black text-slate-900"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarLugarDesglose(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                            title="Eliminar lugar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => agregarLugarDesglose('Makro')}
                          className="px-2 py-0.5 bg-white hover:bg-amber-100 text-[10px] font-bold text-amber-900 border border-amber-200 rounded-md cursor-pointer"
                        >
                          + Makro
                        </button>
                        <button
                          type="button"
                          onClick={() => agregarLugarDesglose('Mercado')}
                          className="px-2 py-0.5 bg-white hover:bg-amber-100 text-[10px] font-bold text-amber-900 border border-amber-200 rounded-md cursor-pointer"
                        >
                          + Mercado
                        </button>
                        <button
                          type="button"
                          onClick={() => agregarLugarDesglose('')}
                          className="px-2 py-0.5 bg-white hover:bg-amber-100 text-[10px] font-bold text-amber-900 border border-amber-200 rounded-md cursor-pointer flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" /> Otro
                        </button>
                      </div>

                      {sumaLugares > 0 && sumaLugares !== totalBoletaGasto && (
                        <button
                          type="button"
                          onClick={() => handleTotalGastoChange(sumaLugares)}
                          className="text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md border border-indigo-200 cursor-pointer"
                        >
                          Aplicar suma al total (S/ {sumaLugares.toFixed(2)})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-black text-lg">
                    S/
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={totalBoletaGasto}
                    onChange={(e) =>
                      handleTotalGastoChange(e.target.value ? parseFloat(e.target.value) : '')
                    }
                    className="w-full pl-11 pr-4 py-2.5 bg-amber-50/40 border border-amber-300 rounded-xl text-lg font-black text-slate-900 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                {/* Resultado del cálculo automático */}
                <div className="pt-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                    <span className="text-[11px] uppercase tracking-wide text-slate-500">
                      Resultado del cálculo automático:
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      (También puedes cambiarlo manualmente)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* Exacto */}
                    <button
                      type="button"
                      onClick={() => {
                        setResultadoCompra('EXACTO')
                        setMontoSobrante('')
                        setMontoAdicional('')
                        if (totalBoletaGasto !== '') {
                          setTotalBoletaGasto(valorAsignado)
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        resultadoCompra === 'EXACTO'
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 shadow-xs'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-extrabold text-xs">🎯 Costó Exacto</span>
                        {resultadoCompra === 'EXACTO' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        Gasto = Caja. Sin vueltos ni deudas.
                      </p>
                    </button>

                    {/* Sobró dinero */}
                    <button
                      type="button"
                      onClick={() => {
                        setResultadoCompra('SOBRANTE')
                        setMontoAdicional('')
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        resultadoCompra === 'SOBRANTE'
                          ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20 text-amber-950 shadow-xs'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-extrabold text-xs">💵 Sobró Vuelto</span>
                        {resultadoCompra === 'SOBRANTE' && (
                          <CheckCircle2 className="w-4 h-4 text-amber-600" />
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        Costó menos. Hay vuelto en efectivo.
                      </p>
                    </button>

                    {/* Faltó dinero */}
                    <button
                      type="button"
                      onClick={() => {
                        setResultadoCompra('ADICIONAL')
                        setMontoSobrante('')
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        resultadoCompra === 'ADICIONAL'
                          ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950 shadow-xs'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-extrabold text-xs">💳 Faltó Dinero</span>
                        {resultadoCompra === 'ADICIONAL' && (
                          <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        Costó más. Alguien puso de su bolsillo.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Detalle si SOBRÓ DINERO */}
                {resultadoCompra === 'SOBRANTE' && (
                  <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-3 animate-in fade-in duration-200">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-amber-900 uppercase">
                          ¿Cuánto dinero sobró de vuelto? (S/) *
                        </label>
                        {totalBoletaGasto !== '' && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                            Calculado: S/ {valorAsignado.toFixed(2)} - S/ {Number(totalBoletaGasto).toFixed(2)}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                          S/
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0.01"
                          max={valorAsignado > 0 ? valorAsignado : undefined}
                          required
                          placeholder="0.00"
                          value={montoSobrante}
                          onChange={(e) => {
                            const val = e.target.value ? parseFloat(e.target.value) : ''
                            setMontoSobrante(val)
                            if (val !== '' && typeof val === 'number') {
                              setTotalBoletaGasto(Number((valorAsignado - val).toFixed(2)))
                            }
                          }}
                          className="w-full pl-9 pr-3 py-2 bg-white border border-amber-300 rounded-xl text-sm font-black text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        />
                      </div>
                      {errorSobrante && (
                        <p className="text-[11px] text-rose-600 font-bold mt-1">
                          ⚠️ {errorSobrante}
                        </p>
                      )}
                    </div>

                    {/* Destino del vuelto */}
                    <div>
                      <label className="block text-[11px] font-bold text-amber-950 uppercase mb-1.5">
                        ¿Qué se hace con este vuelto de S/ {valorSobrante.toFixed(2)}?
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setDestinoSobrante('CAJA')}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            destinoSobrante === 'CAJA'
                              ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 font-bold text-amber-950 shadow-2xs'
                              : 'bg-white/60 border-amber-200/80 text-slate-700'
                          }`}
                        >
                          <p className="font-bold flex items-center gap-1 text-slate-900">
                            <Coins className="w-3.5 h-3.5 text-amber-600" />
                            Regresar a la Caja
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                            Queda como saldo a favor de la máquina
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDestinoSobrante('REPARTO')}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            destinoSobrante === 'REPARTO'
                              ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 font-bold text-amber-950 shadow-2xs'
                              : 'bg-white/60 border-amber-200/80 text-slate-700'
                          }`}
                        >
                          <p className="font-bold flex items-center gap-1 text-slate-900">
                            <Coins className="w-3.5 h-3.5 text-indigo-600" />
                            Repartir entre Socios
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                            Se divide según porcentajes pactados
                          </p>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Detalle si FALTÓ DINERO */}
                {resultadoCompra === 'ADICIONAL' && (
                  <div className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-xl space-y-3 animate-in fade-in duration-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-indigo-950 uppercase">
                            Monto que faltó (S/) *
                          </label>
                          {totalBoletaGasto !== '' && (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full border border-indigo-300">
                              Calculado: S/ {Number(totalBoletaGasto).toFixed(2)} - S/ {valorAsignado.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                            S/
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0.01"
                            required
                            placeholder="0.00"
                            value={montoAdicional}
                            onChange={(e) => {
                              const val = e.target.value ? parseFloat(e.target.value) : ''
                              setMontoAdicional(val)
                              if (val !== '' && typeof val === 'number') {
                                setTotalBoletaGasto(Number((valorAsignado + val).toFixed(2)))
                              }
                            }}
                            className="w-full pl-9 pr-3 py-2 bg-white border border-indigo-300 rounded-xl text-sm font-black text-slate-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-indigo-950 uppercase mb-1">
                          ¿Quién puso este dinero de su bolsillo?
                        </label>
                        <select
                          value={quienAportoAdicional}
                          onChange={(e) => setQuienAportoAdicional(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-indigo-300 rounded-xl text-xs font-bold text-slate-800"
                        >
                          {participantes.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nombre} ({p.rol})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-indigo-100/70 border border-indigo-200 text-[11px] text-indigo-950 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                      <span>
                        Quedará registrado como <strong>deuda pendiente de la máquina hacia {socioAportante}</strong> por S/ {valorAdicional.toFixed(2)}. Se le devolverá en el próximo cierre o recaudación.
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* RESUMEN EN TIEMPO REAL */}
              <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl p-4 shadow-md space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-amber-400" />
                    <span className="text-xs uppercase font-extrabold tracking-wider text-slate-200">
                      Resumen Claro de la Operación
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/30">
                    En Tiempo Real
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">
                      Gasto Real en Mercadería
                    </p>
                    <p className="text-lg font-black text-amber-400 mt-0.5">
                      {formatearMoneda(totalGastadoReal)}
                    </p>
                    <p className="text-[10px] text-slate-400">Total invertido en productos</p>
                  </div>

                  <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">
                      Salida Neta de Caja
                    </p>
                    <p className="text-lg font-black text-white mt-0.5">
                      {formatearMoneda(
                        Math.max(0, valorAsignado - (destinoSobrante === 'CAJA' ? valorSobrante : 0))
                      )}
                    </p>
                    <p className="text-[10px] text-slate-400">Efectivo final que salió de la máquina</p>
                  </div>
                </div>

                <div className="bg-white/10 p-3 rounded-xl text-xs text-slate-200 leading-relaxed">
                  <p className="font-bold text-amber-300 mb-0.5">💡 En palabras sencillas:</p>
                  {resultadoCompra === 'EXACTO' && (
                    <p>
                      Sacaste <strong>{formatearMoneda(valorAsignado)}</strong> de la caja y se gastaron{' '}
                      <strong>{formatearMoneda(valorAsignado)}</strong> exactamente en mercadería. No hay vuelto ni deudas.
                    </p>
                  )}
                  {resultadoCompra === 'SOBRANTE' && (
                    <p>
                      Sacaste <strong>{formatearMoneda(valorAsignado)}</strong> de la caja, pero la mercadería costó solo{' '}
                      <strong className="text-amber-300">{formatearMoneda(totalGastadoReal)}</strong>. El vuelto de{' '}
                      <strong>{formatearMoneda(valorSobrante)}</strong>{' '}
                      {destinoSobrante === 'CAJA'
                        ? 'regresa íntegro a la caja de la máquina.'
                        : 'se reparte inmediatamente entre los 3 socios.'}
                    </p>
                  )}
                  {resultadoCompra === 'ADICIONAL' && (
                    <p>
                      Sacaste <strong>{formatearMoneda(valorAsignado)}</strong> de la caja, pero la mercadería costó{' '}
                      <strong className="text-amber-300">{formatearMoneda(totalGastadoReal)}</strong>. Como faltó dinero,{' '}
                      <strong>{socioAportante}</strong> puso <strong>{formatearMoneda(valorAdicional)}</strong> de su bolsillo. La máquina le devolverá este monto.
                    </p>
                  )}
                </div>
              </div>

              {/* Proveedores */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px] flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-slate-500" />
                    Lugar(es) de Compra / Proveedor:
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Makro, Mercado..."
                    value={proveedor}
                    onChange={(e) => setProveedor(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs focus:ring-1 focus:ring-amber-500 outline-none"
                  />
                  {desgloseLugares.length > 0 && (
                    <p className="text-[10px] text-amber-700 mt-1 font-semibold">
                      ✓ Vinculado con el desglose: {desgloseLugares.map((d) => `${d.lugar} (S/ ${d.monto})`).join(' + ')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Comprobantes / Fotos adjuntas (Compartido para GANAR y COMPRAR) */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <label className="block font-bold text-slate-700 uppercase text-[11px] mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              Comprobantes / Fotos ({comprobantes.length}):
            </label>

            <input
              type="file"
              ref={cameraInputRef}
              accept="image/*"
              capture="environment"
              onChange={handleProcesarFoto}
              className="hidden"
            />
            <input
              type="file"
              ref={galleryInputRef}
              accept="image/*"
              onChange={handleProcesarFoto}
              className="hidden"
            />

            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Cámara
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Galería
              </button>
              {cargandoFoto && <span className="text-slate-400 self-center">Cargando...</span>}
            </div>

            {comprobantes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {comprobantes.map((foto, idx) => (
                  <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shadow-2xs">
                    <img src={foto} alt={`Foto ${idx}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleEliminarFoto(idx)}
                      className="absolute top-0.5 right-0.5 p-0.5 bg-rose-600 text-white rounded-full hover:bg-rose-700 cursor-pointer"
                      title="Eliminar foto"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Descripción / Glosa */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 text-[11px]">
              Descripción / Glosa:
            </label>
            <textarea
              rows={2}
              required
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* Botones de acción */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-2/3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-[0.98]"
            >
              <Save className="w-4 h-4" />
              Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
