import { useState, useMemo, useEffect, useCallback } from 'react'
import { Navbar } from './components/Navbar'
import { MobileBottomNav } from './components/MobileBottomNav'
import { PantallaInicioMovil } from './components/PantallaInicioMovil'
import { DashboardView } from './components/DashboardView'
import { MovimientosView } from './components/MovimientosView'
import { CiclosView } from './components/CiclosView'
import { CierrePeriodoView } from './components/CierrePeriodoView'
import { ParticipantesView } from './components/ParticipantesView'
import { ConfiguracionView } from './components/ConfiguracionView'
import { RegistrarMovimientoModal } from './components/RegistrarMovimientoModal'
import { DetalleMovimientoModal } from './components/DetalleMovimientoModal'
import { AnularMovimientoModal } from './components/AnularMovimientoModal'
import { LoginView } from './components/LoginView'
import { RegistrarFotoModal } from './components/RegistrarFotoModal'
import { GaleriaFotosModal } from './components/GaleriaFotosModal'
import { EditarMovimientoModal } from './components/EditarMovimientoModal'
import { DetalleCajaModal } from './components/DetalleCajaModal'
import { ModalDevolucionAportes } from './components/ModalDevolucionAportes'
import { IniciarCicloModal } from './components/IniciarCicloModal'
import { CerrarAbastecimientoModal } from './components/CerrarAbastecimientoModal'
import { DetalleCicloModal } from './components/DetalleCicloModal'
import { EditarCicloModal } from './components/EditarCicloModal'
import { EliminarCicloModal } from './components/EliminarCicloModal'
import { ModalAviso, type ModalAvisoData } from './components/ModalAviso'
import type {
  ConfigReparto,
  FotoMaquina,
  Movimiento,
  Participante,
  RolDefinicion,
  DeudaSocioCompra,
  CicloMaquina,
  CicloFlujoCaja,
  TipoCiclo,
  PorcentajeDetalle,
} from './types'
import { StorageService } from './utils/storage'
import { DataService } from './utils/dataService'
import { calcularBalance, calcularReparto } from './utils/calculations'
import { actualizarDeudaEnMovimiento, obtenerMetricasDeudasUsuario } from './utils/deudasHelper'
import { useDialog } from './context/DialogContext'

export function App() {
  const { confirmar } = useDialog()
  // Sesión de Usuario Activa
  const [usuarioActual, setUsuarioActual] = useState<Participante | null>(() =>
    StorageService.getSesionUsuario()
  )

  // Roles y Permisos del Sistema
  const [roles, setRoles] = useState<RolDefinicion[]>(() =>
    StorageService.getRoles()
  )

  // Pantalla inicial: true = panel completo, false = pantalla táctil rápida
  const [modoAdmin, setModoAdmin] = useState(false)

  const [vistaActual, setVistaActual] = useState<
    'dashboard' | 'movimientos' | 'ciclos' | 'cierre' | 'participantes' | 'config'
  >('dashboard')

  // Estados de datos
  const [participantes, setParticipantes] = useState<Participante[]>(() =>
    StorageService.getParticipantes()
  )
  const [configs, setConfigs] = useState<ConfigReparto[]>(() =>
    StorageService.getConfigRepartos()
  )
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [fotosMaquina, setFotosMaquina] = useState<FotoMaquina[]>(() =>
    StorageService.getFotosMaquina()
  )
  const [ciclos, setCiclos] = useState<CicloMaquina[]>(() =>
    StorageService.getCiclos()
  )
  const [ciclosFlujo, setCiclosFlujo] = useState<CicloFlujoCaja[]>(() =>
    StorageService.getCiclosFlujo()
  )
  const [tableFlujoMissing, setTableFlujoMissing] = useState(false)

  // Estado conexión Supabase
  const [conectadoSupabase, setConectadoSupabase] = useState(false)
  const [mensajeSupabase, setMensajeSupabase] = useState('Verificando conexión...')

  // Modales
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false)
  const [tipoModalInicial, setTipoModalInicial] = useState<'GANAR' | 'COMPRAR'>('GANAR')
  const [modalIniciarCicloAbierto, setModalIniciarCicloAbierto] = useState(false)
  const [modalCerrarAbastAbierto, setModalCerrarAbastAbierto] = useState(false)
  const [detalleCicloSeleccionado, setDetalleCicloSeleccionado] = useState<CicloMaquina | null>(null)
  const [cicloAEditar, setCicloAEditar] = useState<CicloMaquina | null>(null)
  const [cicloAEliminar, setCicloAEliminar] = useState<CicloMaquina | null>(null)
  const [detalleMov, setDetalleMov] = useState<Movimiento | null>(null)
  const [movAAnular, setMovAAnular] = useState<Movimiento | null>(null)
  const [modalFotoAbierto, setModalFotoAbierto] = useState(false)
  const [modalGaleriaAbierto, setModalGaleriaAbierto] = useState(false)
  const [movAEditar, setMovAEditar] = useState<Movimiento | null>(null)
  const [modalCajaAbierto, setModalCajaAbierto] = useState(false)
  const [modalDevolucionAbierto, setModalDevolucionAbierto] = useState(false)
  const [modalAvisoData, setModalAvisoData] = useState<ModalAvisoData | null>(null)

  const mostrarAviso = useCallback((aviso: Omit<ModalAvisoData, 'isOpen'>) => {
    setModalAvisoData({ ...aviso, isOpen: true })
  }, [])

  // Permisos dinámicos del usuario activo
  const permisos = useMemo(() => {
    return StorageService.getPermisos(usuarioActual)
  }, [usuarioActual, roles])

  // Métricas reactivas de deudas y aportes para la campanita de notificación
  const metricasDeudas = useMemo(() => {
    if (!usuarioActual) {
      return { badgeNotificaciones: 0, totalQueDebo: 0, totalQueMeDeben: 0 }
    }
    return obtenerMetricasDeudasUsuario(movimientos, participantes, usuarioActual)
  }, [movimientos, participantes, usuarioActual])

  const cantidadAportesPendientes = metricasDeudas.badgeNotificaciones
  const montoAportesPendientes = metricasDeudas.totalQueDebo + metricasDeudas.totalQueMeDeben

  // Balance general para Saldo en Caja en navbar
  const balanceGeneral = useMemo(() => calcularBalance(movimientos), [movimientos])

  // Ciclo activo actual de la máquina (Ruta de Abastecimiento o Ganancia)
  const cicloActivo = useMemo(() => ciclos.find((c) => c.estado !== 'CERRADO') || null, [ciclos])

  // Cargar datos
  const cargarDatos = useCallback(async () => {
    const estado = await DataService.verificarConexionSupabase()
    setConectadoSupabase(estado.conectado)
    setMensajeSupabase(estado.mensaje)

    const [parts, cfgs, movs, rls, fts, cls, clsFlujo] = await Promise.all([
      DataService.getParticipantes(),
      DataService.getConfigRepartos(),
      DataService.getMovimientos(),
      DataService.getRoles(),
      DataService.getFotosMaquina(),
      DataService.getCiclos(),
      DataService.getCiclosFlujo(),
    ])

    setParticipantes(parts)
    setConfigs(cfgs)
    setMovimientos(movs)
    setRoles(rls)
    setFotosMaquina(fts)
    setCiclos(cls)
    setCiclosFlujo(clsFlujo.data)
    setTableFlujoMissing(Boolean(clsFlujo.tableMissing))

    // Sincronizar sesión activa si el rol o PIN fue actualizado en la nube
    setUsuarioActual((prev) => {
      if (!prev) return null
      const updated = parts.find((p) => p.id === prev.id)
      if (updated) {
        StorageService.saveSesionUsuario(updated)
        return updated
      }
      return prev
    })
  }, [])

  useEffect(() => {
    cargarDatos()

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        cargarDatos()
      }
    }

    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    }
  }, [cargarDatos])

  // Manejo de Inicio y Cierre de Sesión
  const handleLoginExitoso = (usuario: Participante) => {
    StorageService.saveSesionUsuario(usuario)
    setUsuarioActual(usuario)

    const userPerms = StorageService.getPermisos(usuario)

    // Si es Dueño del local (Elsa), llevar directo a la vista de Movimientos
    if (!userPerms.puede_ganar && !userPerms.puede_comprar && userPerms.puede_ver_movimientos) {
      setModoAdmin(true)
      setVistaActual('movimientos')
    } else {
      setModoAdmin(false)
      setVistaActual('dashboard')
    }
  }

  const handleCerrarSesion = () => {
    StorageService.clearSesionUsuario()
    setUsuarioActual(null)
    setModoAdmin(false)
  }

  // Iniciar un nuevo ciclo con Foto(s) ANTES obligatoria y selección de ruta
  const handleIniciarCiclo = async (datos: {
    tipo: TipoCiclo
    fotoAntes: string
    fotosAntes?: string[]
    observaciones?: string
  }) => {
    const ahora = new Date()
    const fecha = ahora.toISOString().split('T')[0]
    const hora = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const correlativo = (ciclos.length + 1).toString().padStart(3, '0')
    const listaFotosAntes = datos.fotosAntes && datos.fotosAntes.length > 0 ? datos.fotosAntes : [datos.fotoAntes]

    const nuevoCiclo: CicloMaquina = {
      id: `ciclo-${Date.now()}`,
      codigo: `CICLO-${correlativo}`,
      tipo: datos.tipo,
      estado: 'INICIADO',
      fecha_inicio: fecha,
      hora_inicio: hora,
      iniciado_por: usuarioActual?.id || '',
      iniciado_por_nombre: usuarioActual?.nombre || '',
      foto_antes_url: datos.fotoAntes,
      fotos_antes_urls: listaFotosAntes,
      observaciones_antes: datos.observaciones,
      etapa_actual:
        datos.tipo === 'ABASTECIMIENTO'
          ? 'Foto antes tomada - Esperando compra de mercadería'
          : 'Foto antes tomada - Esperando retiro y distribución de recaudación',
      movimiento_ids: [],
      creado_el: ahora.toISOString(),
      actualizado_el: ahora.toISOString(),
    }

    await DataService.saveCiclo(nuevoCiclo)
    setCiclos((prev) => [nuevoCiclo, ...prev])

    // Registrar en histórico de fotos de la máquina todas las fotos iniciales
    const nuevasFotosHistorico: FotoMaquina[] = listaFotosAntes.map((fUrl, idx) => ({
      id: `foto-${Date.now()}-${idx}`,
      tipo: 'ANTES',
      fecha: fecha,
      hora: hora,
      foto_url: fUrl,
      registrado_por: usuarioActual?.id || '',
      observaciones: `Foto ${idx + 1}/${listaFotosAntes.length} del Ciclo de ${
        datos.tipo === 'ABASTECIMIENTO' ? 'Abastecimiento' : 'Ganancia'
      }${datos.observaciones ? `: ${datos.observaciones}` : ''}`,
      ciclo_id: nuevoCiclo.id,
      creado_el: ahora.toISOString(),
    }))

    for (const nf of nuevasFotosHistorico) {
      await DataService.saveFotoMaquina(nf)
    }
    setFotosMaquina((prev) => [...nuevasFotosHistorico, ...prev])
  }

  // Cerrar ciclo de abastecimiento con Foto(s) DESPUÉS
  const handleCerrarAbastecimiento = async (datos: {
    fotoDespues: string
    fotosDespues?: string[]
    observaciones?: string
  }) => {
    if (!cicloActivo) return
    const ahora = new Date()
    const fecha = ahora.toISOString().split('T')[0]
    const hora = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const listaFotosDespues = datos.fotosDespues && datos.fotosDespues.length > 0 ? datos.fotosDespues : [datos.fotoDespues]

    const cicloCerrado: CicloMaquina = {
      ...cicloActivo,
      estado: 'CERRADO',
      fecha_despues: fecha,
      hora_despues: hora,
      cerrado_por: usuarioActual?.id || '',
      cerrado_por_nombre: usuarioActual?.nombre || '',
      foto_despues_url: datos.fotoDespues,
      fotos_despues_urls: listaFotosDespues,
      observaciones_despues: datos.observaciones,
      etapa_actual: 'Ciclo cerrado - Máquina abastecida y vitrina auditada',
      actualizado_el: ahora.toISOString(),
    }

    await DataService.updateCiclo(cicloCerrado)
    setCiclos((prev) => prev.map((c) => (c.id === cicloCerrado.id ? cicloCerrado : c)))

    // Registrar en histórico de fotos todas las fotos de cierre
    const nuevasFotosHistorico: FotoMaquina[] = listaFotosDespues.map((fUrl, idx) => ({
      id: `foto-${Date.now()}-${idx}`,
      tipo: 'DESPUES',
      fecha: fecha,
      hora: hora,
      foto_url: fUrl,
      registrado_por: usuarioActual?.id || '',
      observaciones: `Foto final ${idx + 1}/${listaFotosDespues.length} de cierre de abastecimiento${
        datos.observaciones ? `: ${datos.observaciones}` : ''
      }`,
      ciclo_id: cicloActivo.id,
      creado_el: ahora.toISOString(),
    }))

    for (const nf of nuevasFotosHistorico) {
      await DataService.saveFotoMaquina(nf)
    }
    setFotosMaquina((prev) => [...nuevasFotosHistorico, ...prev])
  }

  // Cancelar ciclo activo manualmente
  const handleCancelarCiclo = async (cicloId: string) => {
    const ok = await confirmar({
      tipo: 'alerta',
      titulo: 'Cancelar ciclo activo',
      mensaje: '¿Deseas cancelar este ciclo activo?',
      textoConfirmar: 'Sí, cancelar ciclo',
      textoCancelar: 'Volver',
      esPeligroso: true,
    })
    if (ok) {
      const ciclo = ciclos.find((c) => c.id === cicloId)
      if (!ciclo) return
      const ahora = new Date()
      const fecha = ahora.toISOString().split('T')[0]
      const hora = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

      const cancelado: CicloMaquina = {
        ...ciclo,
        estado: 'CERRADO',
        fecha_despues: fecha,
        hora_despues: hora,
        cerrado_por: usuarioActual?.id || '',
        cerrado_por_nombre: usuarioActual?.nombre || '',
        etapa_actual: 'Ciclo cancelado anticipadamente',
        observaciones_despues: 'Cancelado por el usuario',
        actualizado_el: ahora.toISOString(),
      }
      await DataService.updateCiclo(cancelado)
      setCiclos((prev) => prev.map((c) => (c.id === cancelado.id ? cancelado : c)))
    }
  }

  // Guardar edición completa de un ciclo y sus movimientos
  const handleGuardarEdicionCiclo = async (
    cicloActualizado: CicloMaquina,
    movimientosModificados?: Movimiento[]
  ) => {
    await DataService.updateCicloCompleto(cicloActualizado, movimientosModificados)
    setCiclos((prev) =>
      prev.map((c) => (c.id === cicloActualizado.id ? cicloActualizado : c))
    )
    if (movimientosModificados && movimientosModificados.length > 0) {
      setMovimientos((prev) => {
        const modMap = new Map(movimientosModificados.map((m) => [m.id, m]))
        return prev.map((m) => modMap.get(m.id) || m)
      })
    }
    mostrarAviso({
      tipo: 'exito',
      titulo: 'Ciclo Actualizado',
      mensaje: `El ciclo ${cicloActualizado.codigo} y sus registros vinculados fueron actualizados con éxito.`,
    })
  }

  // Confirmar eliminación en cascada de un ciclo
  const handleConfirmarEliminacionCiclo = async (cicloId: string) => {
    const cicloAElim = ciclos.find((c) => c.id === cicloId)
    const codigo = cicloAElim?.codigo || 'seleccionado'
    const { deletedMovimientoIds } = await DataService.deleteCiclo(cicloId)

    setCiclos((prev) => prev.filter((c) => c.id !== cicloId))
    setMovimientos((prev) =>
      prev.filter((m) => !deletedMovimientoIds.includes(m.id) && m.ciclo_id !== cicloId)
    )
    setFotosMaquina((prev) => prev.filter((f) => f.ciclo_id !== cicloId))

    if (detalleCicloSeleccionado?.id === cicloId) {
      setDetalleCicloSeleccionado(null)
    }

    mostrarAviso({
      tipo: 'exito',
      titulo: 'Ciclo Eliminado',
      mensaje: `El ciclo ${codigo} y ${deletedMovimientoIds.length} movimiento(s) contable(s) vinculados fueron eliminados correctamente. El balance de caja y reportes se recalcularon.`,
    })
  }

  // Triggers para abrir Ganar o Comprar
  const abrirRegistroGanar = () => {
    if (!permisos.puede_ganar) {
      mostrarAviso({
        tipo: 'alerta',
        titulo: 'Permiso Requerido',
        mensaje: 'Tu rol actual no tiene permisos configurados para registrar ganancias.',
      })
      return
    }
    if (!cicloActivo) {
      handleNuevoMovimientoSegunCiclo()
      return
    }
    if (cicloActivo.tipo === 'ABASTECIMIENTO') {
      mostrarAviso({
        tipo: 'alerta',
        titulo: 'Ruta de Abastecimiento en Curso',
        mensaje:
          'El ciclo activo es de ABASTECIMIENTO. En esta ruta solo se registran compras de productos. Para recaudar dinero debe completarse este ciclo e iniciar una ruta de recaudación.',
      })
      return
    }
    setTipoModalInicial('GANAR')
    setModalRegistroAbierto(true)
  }

  const abrirRegistroComprar = () => {
    if (!permisos.puede_comprar) {
      mostrarAviso({
        tipo: 'alerta',
        titulo: 'Permiso Requerido',
        mensaje: 'Tu rol actual no tiene permisos configurados para registrar compras.',
      })
      return
    }
    if (!cicloActivo) {
      handleNuevoMovimientoSegunCiclo()
      return
    }
    if (cicloActivo.tipo === 'GANANCIA') {
      mostrarAviso({
        tipo: 'alerta',
        titulo: 'Ruta de Ganancia en Curso',
        mensaje:
          'El ciclo activo es de GANANCIA. En esta ruta solo se registra recaudación de dinero. Para comprar mercadería debe completarse este ciclo e iniciar una ruta de abastecimiento.',
      })
      return
    }
    setTipoModalInicial('COMPRAR')
    setModalRegistroAbierto(true)
  }

  // Helper para botón 'Nuevo Movimiento' en panel completo según el ciclo activo
  const handleNuevoMovimientoSegunCiclo = () => {
    if (!cicloActivo) {
      if (permisos.puede_foto_maquina) {
        mostrarAviso({
          tipo: 'ciclo_requerido',
          titulo: 'Máquina sin Ciclo Activo',
          mensaje:
            'Para registrar compras o recaudaciones, primero debes aperturar el ciclo tomando la foto previa de la máquina.',
          accionPrincipal: {
            texto: 'Iniciar Ciclo Ahora',
            onClick: () => setModalIniciarCicloAbierto(true),
          },
          textoBotonCerrar: 'Cancelar',
        })
      } else {
        mostrarAviso({
          tipo: 'ciclo_requerido',
          titulo: 'Máquina sin Ciclo Activo',
          mensaje:
            'La máquina no tiene un ciclo activo en este momento. La operadora debe iniciar el ciclo con la foto previa para habilitar compras o recaudaciones.',
          textoBotonCerrar: 'Entendido',
        })
      }
      return
    }
    if (cicloActivo.tipo === 'ABASTECIMIENTO') {
      abrirRegistroComprar()
    } else {
      abrirRegistroGanar()
    }
  }

  const abrirRegistroFotoMaquina = () => {
    if (!permisos.puede_foto_maquina) {
      mostrarAviso({
        tipo: 'alerta',
        titulo: 'Permiso Requerido',
        mensaje: 'Tu rol actual no tiene permisos para registrar fotos de la máquina.',
      })
      return
    }
    setModalFotoAbierto(true)
  }

  // Guardar un nuevo movimiento (y su sobrante vinculado si aplica)
  const handleMovimientoGuardado = async (
    nuevo: Movimiento,
    movSobranteAsociado?: Movimiento
  ) => {
    let movNuevo = nuevo
    let movSob = movSobranteAsociado

    if (cicloActivo) {
      movNuevo = { ...movNuevo, ciclo_id: cicloActivo.id }
      if (movSob) {
        movSob = { ...movSob, ciclo_id: cicloActivo.id }
      }
    }

    await DataService.saveMovimiento(movNuevo)
    if (movSob) {
      await DataService.saveMovimiento(movSob)
    }

    let nuevosMovimientos = [movNuevo, ...movimientos]
    if (movSob) {
      nuevosMovimientos = [movSob, ...nuevosMovimientos]
    }
    setMovimientos(nuevosMovimientos)

    // Si hay ciclo activo, avanzar o cerrar de acuerdo con el tipo de ruta
    if (cicloActivo) {
      const ahora = new Date()
      if (cicloActivo.tipo === 'ABASTECIMIENTO') {
        const cicloActualizado: CicloMaquina = {
          ...cicloActivo,
          estado: 'EN_PROCESO',
          movimiento_ids: [...(cicloActivo.movimiento_ids || []), movNuevo.id],
          monto_involucrado: movNuevo.total_gastado,
          etapa_actual: 'Compra registrada - Esperando foto final de abastecimiento de vitrina',
          actualizado_el: ahora.toISOString(),
        }
        await DataService.updateCiclo(cicloActualizado)
        setCiclos((prev) =>
          prev.map((c) => (c.id === cicloActualizado.id ? cicloActualizado : c))
        )
      } else if (cicloActivo.tipo === 'GANANCIA') {
        // En Ganancia: finaliza automáticamente con el reparto del dinero
        const fecha = ahora.toISOString().split('T')[0]
        const hora = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        const cicloActualizado: CicloMaquina = {
          ...cicloActivo,
          estado: 'CERRADO',
          fecha_despues: fecha,
          hora_despues: hora,
          cerrado_por: usuarioActual?.id || '',
          cerrado_por_nombre: usuarioActual?.nombre || '',
          movimiento_ids: [...(cicloActivo.movimiento_ids || []), movNuevo.id],
          monto_involucrado: movNuevo.monto_ganado,
          etapa_actual: 'Ciclo cerrado - Recaudación distribuida automáticamente',
          actualizado_el: ahora.toISOString(),
        }
        await DataService.updateCiclo(cicloActualizado)
        setCiclos((prev) =>
          prev.map((c) => (c.id === cicloActualizado.id ? cicloActualizado : c))
        )
      }
    }
  }

  // Actualizar movimiento editado (recalculando movimientos vinculados y ciclo si aplica)
  const handleMovimientoActualizado = async (
    actualizado: Movimiento,
    porcentajesSobrante?: PorcentajeDetalle[]
  ) => {
    let movActualizadoFinal = actualizado
    let movSobranteActualizado: Movimiento | null = null
    let movSobranteNuevo: Movimiento | null = null

    if (actualizado.movimiento_sobrante_repartido_id) {
      const movSob = movimientos.find(
        (m) => m.id === actualizado.movimiento_sobrante_repartido_id
      )
      if (movSob) {
        if (
          actualizado.tipo === 'COMPRAR' &&
          actualizado.destino_sobrante === 'REPARTO' &&
          (actualizado.monto_sobrante || 0) > 0
        ) {
          const nuevoSobrante = actualizado.monto_sobrante || 0
          const porcentajesSob =
            porcentajesSobrante && porcentajesSobrante.length > 0
              ? porcentajesSobrante
              : movSob.snapshot_porcentajes && movSob.snapshot_porcentajes.length > 0
              ? movSob.snapshot_porcentajes
              : configs.find((c) => c.tipo === 'sobrante')?.detalles || []
          movSobranteActualizado = {
            ...movSob,
            estado: 'REGISTRADO',
            fecha: actualizado.fecha,
            monto_ganado: nuevoSobrante,
            snapshot_porcentajes: porcentajesSob,
            reparto: calcularReparto(nuevoSobrante, porcentajesSob),
          }
        } else {
          movSobranteActualizado = {
            ...movSob,
            estado: 'ANULADO',
            motivo_anulacion: 'Sobrante modificado al editar la compra',
          }
        }
        await DataService.updateMovimiento(movSobranteActualizado)
      }
    } else if (
      actualizado.tipo === 'COMPRAR' &&
      actualizado.destino_sobrante === 'REPARTO' &&
      (actualizado.monto_sobrante || 0) > 0
    ) {
      const nuevoSobrante = actualizado.monto_sobrante || 0
      const porcentajesSob =
        porcentajesSobrante && porcentajesSobrante.length > 0
          ? porcentajesSobrante
          : configs.find((c) => c.tipo === 'sobrante')?.detalles || []
      const idMovSobrante = 'mov-sob-' + Date.now()
      movSobranteNuevo = {
        id: idMovSobrante,
        codigo: 'SOB-' + Date.now().toString().slice(-4),
        fecha: actualizado.fecha,
        tipo: 'GANAR',
        descripcion: `Reparto de vuelto sobrante de compra ${actualizado.codigo}`,
        registrado_por: actualizado.registrado_por,
        estado: 'REGISTRADO',
        monto_ganado: nuevoSobrante,
        origen_ganancia: 'SOBRANTE_COMPRA',
        origen_movimiento_id: actualizado.id,
        ciclo_id: actualizado.ciclo_id,
        snapshot_porcentajes: [...porcentajesSob],
        reparto: calcularReparto(nuevoSobrante, porcentajesSob),
        creado_el: new Date().toISOString(),
      }
      movActualizadoFinal = {
        ...actualizado,
        movimiento_sobrante_repartido_id: idMovSobrante,
      }
      await DataService.saveMovimiento(movSobranteNuevo)
    }

    await DataService.updateMovimiento(movActualizadoFinal)

    setMovimientos((prev) => {
      const actualizados = prev.map((m) => {
        if (m.id === movActualizadoFinal.id) return movActualizadoFinal
        if (movSobranteActualizado && m.id === movSobranteActualizado.id) {
          return movSobranteActualizado
        }
        return m
      })
      return movSobranteNuevo ? [movSobranteNuevo, ...actualizados] : actualizados
    })

    if (detalleMov && detalleMov.id === movActualizadoFinal.id) {
      setDetalleMov(movActualizadoFinal)
    }

    // Sincronizar ciclo vinculado si existe
    if (actualizado.ciclo_id) {
      const cicloVinculado = ciclos.find((c) => c.id === actualizado.ciclo_id)
      if (cicloVinculado) {
        const nuevoMontoCiclo =
          actualizado.tipo === 'GANAR'
            ? actualizado.monto_ganado || 0
            : actualizado.total_gastado || 0
        const nuevoTipoCiclo =
          actualizado.tipo === 'GANAR' ? 'GANANCIA' : 'ABASTECIMIENTO'
        const cicloActualizado: CicloMaquina = {
          ...cicloVinculado,
          tipo: nuevoTipoCiclo,
          monto_involucrado: nuevoMontoCiclo,
          actualizado_el: new Date().toISOString(),
        }
        await DataService.updateCiclo(cicloActualizado)
        setCiclos((prev) =>
          prev.map((c) => (c.id === cicloActualizado.id ? cicloActualizado : c))
        )
      }
    }
  }

  // Cambiar estado de aporte adicional (DEVUELTO o PENDIENTE)
  const handleCambiarEstadoAporte = async (
    movimientoId: string,
    nuevoEstado: 'DEVUELTO' | 'PENDIENTE'
  ) => {
    const mov = movimientos.find((m) => m.id === movimientoId)
    if (!mov) return

    const hoy = new Date().toISOString().split('T')[0]
    let nuevosAportes = mov.aportes_adicionales ? [...mov.aportes_adicionales] : []

    if (nuevosAportes.length === 0 && (mov.monto_adicional || 0) > 0) {
      nuevosAportes = [
        {
          id: `ap-${mov.id}`,
          participante_id: mov.quien_aporto_adicional || usuarioActual?.id || '',
          monto: mov.monto_adicional || 0,
          estado: nuevoEstado,
          fecha_devolucion: nuevoEstado === 'DEVUELTO' ? hoy : undefined,
          devuelto_por: nuevoEstado === 'DEVUELTO' ? usuarioActual?.nombre : undefined,
        },
      ]
    } else {
      nuevosAportes = nuevosAportes.map((ap) => ({
        ...ap,
        estado: nuevoEstado,
        fecha_devolucion: nuevoEstado === 'DEVUELTO' ? hoy : undefined,
        devuelto_por: nuevoEstado === 'DEVUELTO' ? usuarioActual?.nombre : undefined,
      }))
    }

    const actualizado: Movimiento = {
      ...mov,
      aportes_adicionales: nuevosAportes,
      aporte_devuelto: nuevoEstado === 'DEVUELTO',
      fecha_devolucion_aporte: nuevoEstado === 'DEVUELTO' ? hoy : undefined,
      devuelto_por: nuevoEstado === 'DEVUELTO' ? usuarioActual?.nombre : undefined,
    }

    await DataService.updateMovimiento(actualizado)
    setMovimientos((prev) =>
      prev.map((m) => (m.id === actualizado.id ? actualizado : m))
    )
    if (detalleMov && detalleMov.id === movimientoId) {
      setDetalleMov(actualizado)
    }
  }

  // Guardar devolución masiva de aportes con comprobantes opcionales
  const handleGuardarDevolucion = async (
    devoluciones: Array<{ movimientoId: string; monto: number; socioId: string }>,
    datos: {
      fecha: string
      observaciones: string
      comprobantes: string[]
      devueltoPorNombre: string
    }
  ) => {
    let nuevosMovimientos = [...movimientos]

    for (const dev of devoluciones) {
      const idx = nuevosMovimientos.findIndex((m) => m.id === dev.movimientoId)
      if (idx >= 0) {
        const mov = nuevosMovimientos[idx]
        let aportes = mov.aportes_adicionales ? [...mov.aportes_adicionales] : []

        if (aportes.length === 0 && (mov.monto_adicional || 0) > 0) {
          aportes = [
            {
              id: `ap-${mov.id}`,
              participante_id: dev.socioId,
              monto: dev.monto,
              estado: 'DEVUELTO',
              fecha_devolucion: datos.fecha,
              devuelto_por: datos.devueltoPorNombre,
              comprobantes_devolucion: datos.comprobantes,
              observaciones_devolucion: datos.observaciones,
            },
          ]
        } else {
          aportes = aportes.map((ap) => {
            if (ap.participante_id === dev.socioId || aportes.length === 1) {
              return {
                ...ap,
                estado: 'DEVUELTO' as const,
                fecha_devolucion: datos.fecha,
                devuelto_por: datos.devueltoPorNombre,
                comprobantes_devolucion: datos.comprobantes,
                observaciones_devolucion: datos.observaciones,
              }
            }
            return ap
          })
        }

        const actualizado: Movimiento = {
          ...mov,
          aportes_adicionales: aportes,
          aporte_devuelto: true,
          fecha_devolucion_aporte: datos.fecha,
          devuelto_por: datos.devueltoPorNombre,
          comprobantes_devolucion: datos.comprobantes,
          observaciones_devolucion: datos.observaciones,
        }

        nuevosMovimientos[idx] = actualizado
        await DataService.updateMovimiento(actualizado)
      }
    }

    setMovimientos(nuevosMovimientos)
  }

  // Actualizar una deuda específica entre socios
  const handleActualizarDeuda = async (
    movimientoId: string,
    deudaActualizada: DeudaSocioCompra
  ) => {
    const mov = movimientos.find((m) => m.id === movimientoId)
    if (!mov) return

    const actualizado = actualizarDeudaEnMovimiento(mov, deudaActualizada, participantes)
    await DataService.updateMovimiento(actualizado)
    setMovimientos((prev) =>
      prev.map((m) => (m.id === actualizado.id ? actualizado : m))
    )
    if (detalleMov && detalleMov.id === movimientoId) {
      setDetalleMov(actualizado)
    }
  }

  // Guardar nueva foto de la máquina
  const handleFotoGuardada = async (foto: FotoMaquina) => {
    await DataService.saveFotoMaquina(foto)
    setFotosMaquina([foto, ...fotosMaquina])
  }

  // Eliminar foto de la máquina (Rol Admin)
  const handleEliminarFotoMaquina = async (foto: FotoMaquina) => {
    await DataService.deleteFotoMaquina(foto.id)
    setFotosMaquina((prev) => prev.filter((f) => f.id !== foto.id))
    mostrarAviso({
      tipo: 'exito',
      titulo: 'Foto Eliminada',
      mensaje: 'La fotografía ha sido eliminada del historial exitosamente.',
    })
  }

  // Anular un movimiento con motivo obligatorio
  const handleConfirmarAnulacion = async (id: string, motivo: string) => {
    await DataService.anularMovimiento(id, motivo)

    const nuevosMovimientos = movimientos.map((m) => {
      if (m.id === id) {
        return {
          ...m,
          estado: 'ANULADO' as const,
          motivo_anulacion: motivo,
        }
      }
      if (m.origen_movimiento_id === id) {
        return {
          ...m,
          estado: 'ANULADO' as const,
          motivo_anulacion: `Anulación automática por anulación de compra origen (${motivo})`,
        }
      }
      return m
    })

    setMovimientos(nuevosMovimientos)
  }

  // Guardar nueva vigencia de reparto (Solo Admin)
  const handleGuardarConfig = async (nueva: ConfigReparto) => {
    if (!permisos.puede_config_reparto) return
    await DataService.saveConfigReparto(nueva)
    setConfigs([nueva, ...configs])
  }

  // Actualizar datos de participante
  const handleActualizarParticipante = async (part: Participante) => {
    await DataService.saveParticipante(part)
    setParticipantes(participantes.map((p) => (p.id === part.id ? part : p)))
    if (usuarioActual && usuarioActual.id === part.id) {
      setUsuarioActual(part)
      StorageService.saveSesionUsuario(part)
    }
  }

  // Crear nuevo participante (Solo Admin)
  const handleCrearParticipante = async (nuevo: Participante) => {
    await DataService.saveParticipante(nuevo)
    setParticipantes([...participantes, nuevo])
  }

  // Guardar roles (Solo Admin)
  const handleGuardarRoles = async (nuevosRoles: RolDefinicion[]) => {
    await DataService.saveRoles(nuevosRoles)
    setRoles(nuevosRoles)
  }

  // Restaurar aplicativo de fábrica (Solo Admin): vacía movimientos, ciclos y multimedias
  const handleVaciarMovimientos = async () => {
    if (!permisos.puede_gestionar_usuarios) return
    const ok = await confirmar({
      tipo: 'error',
      titulo: 'Restaurar aplicativo de fábrica',
      mensaje:
        '¿Estás seguro de que deseas RESTAURAR DE FÁBRICA el aplicativo? Esta acción eliminará permanentemente todos los movimientos, ciclos de máquina y fotos/multimedias cargados tanto en Supabase como en tu navegador.',
      textoConfirmar: 'Sí, restaurar todo',
      textoCancelar: 'Cancelar',
      esPeligroso: true,
    })
    if (ok) {
      await DataService.restaurarDeFabrica()
      setMovimientos([])
      setCiclos([])
      setFotosMaquina([])
      setDetalleCicloSeleccionado(null)
      setDetalleMov(null)
      mostrarAviso({
        tipo: 'exito',
        titulo: 'Aplicativo Restaurado de Fábrica',
        mensaje:
          'Se han eliminado todos los movimientos, ciclos de máquina y fotos/multimedias. El sistema ha quedado en cero y listo para su uso.',
      })
    }
  }

  // Si no hay sesión iniciada, mostrar Pantalla de Login con PIN de 4 dígitos
  if (!usuarioActual) {
    return (
      <LoginView
        participantes={participantes}
        onLoginExitoso={handleLoginExitoso}
      />
    )
  }

  return (
    <>
      {/* VISTA 1: PANTALLA INICIAL MÓVIL */}
      {!modoAdmin ? (
        <PantallaInicioMovil
          saldoCaja={balanceGeneral.saldoCaja}
          conectadoSupabase={conectadoSupabase}
          movimientos={movimientos}
          fotosMaquina={fotosMaquina}
          usuarioActual={usuarioActual}
          permisos={permisos}
          onAbrirGanar={abrirRegistroGanar}
          onAbrirComprar={abrirRegistroComprar}
          onAbrirFotoMaquina={abrirRegistroFotoMaquina}
          onAbrirGaleriaFotos={() => setModalGaleriaAbierto(true)}
          onIngresarSistema={() => {
            if (permisos.puede_ver_movimientos && !permisos.puede_ver_dashboard) {
              setVistaActual('movimientos')
            }
            setModoAdmin(true)
          }}
          onIrAConfiguracion={() => {
            setModoAdmin(true)
            setVistaActual('config')
          }}
          onIrACierre={() => {
            setModoAdmin(true)
            setVistaActual('cierre')
          }}
          onCerrarSesion={handleCerrarSesion}
          onVerDetalle={(m) => setDetalleMov(m)}
          onAbrirDetalleCaja={() => setModalCajaAbierto(true)}
          cantidadAportesPendientes={cantidadAportesPendientes}
          montoAportesPendientes={montoAportesPendientes}
          onAbrirDevolucionAportes={() => setModalDevolucionAbierto(true)}
          ciclos={ciclos}
          onAbrirIniciarCiclo={() => setModalIniciarCicloAbierto(true)}
          onAbrirCerrarAbastecimiento={() => setModalCerrarAbastAbierto(true)}
          onVerDetalleCiclo={(c) => setDetalleCicloSeleccionado(c)}
          onCancelarCiclo={handleCancelarCiclo}
          onEditarCiclo={(c) => setCicloAEditar(c)}
          onEliminarCiclo={(c) => setCicloAEliminar(c)}
        />
      ) : (
        /* VISTA 2: PANEL COMPLETO CON ACCESO CONTROLADO POR ROLES */
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
          <Navbar
            vistaActual={vistaActual}
            setVistaActual={setVistaActual}
            saldoCaja={balanceGeneral.saldoCaja}
            conectadoSupabase={conectadoSupabase}
            usuarioActual={usuarioActual}
            permisos={permisos}
            cicloActivo={cicloActivo}
            onNuevoMovimiento={handleNuevoMovimientoSegunCiclo}
            onAbrirFotoMaquina={abrirRegistroFotoMaquina}
            onAbrirDetalleCaja={() => setModalCajaAbierto(true)}
            cantidadAportesPendientes={cantidadAportesPendientes}
            montoAportesPendientes={montoAportesPendientes}
            onAbrirDevolucionAportes={() => setModalDevolucionAbierto(true)}
            onReset={handleVaciarMovimientos}
            onVolverInicio={() => setModoAdmin(false)}
            onCerrarSesion={handleCerrarSesion}
          />

          <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-6 pb-24 md:pb-6">
            {/* Dashboard: solo si tiene permiso */}
            {vistaActual === 'dashboard' && permisos.puede_ver_dashboard && (
              <DashboardView
                movimientos={movimientos}
                participantes={participantes}
                onNuevoMovimiento={handleNuevoMovimientoSegunCiclo}
                onVerMovimientos={() => setVistaActual('movimientos')}
                onAbrirDetalleCaja={() => setModalCajaAbierto(true)}
              />
            )}

            {/* Ciclos de Máquina (Ruta de Abastecimiento & Ganancia) */}
            {vistaActual === 'ciclos' && (
              <CiclosView
                ciclos={ciclos}
                movimientos={movimientos}
                participantes={participantes}
                usuarioActual={usuarioActual}
                onAbrirIniciarCiclo={() => setModalIniciarCicloAbierto(true)}
                onVerDetalleCiclo={(c) => setDetalleCicloSeleccionado(c)}
                onAbrirCerrarAbastecimiento={() => setModalCerrarAbastAbierto(true)}
                onEditarCiclo={(c) => setCicloAEditar(c)}
                onEliminarCiclo={(c) => setCicloAEliminar(c)}
              />
            )}

            {/* Movimientos: para roles con permiso de ver movimientos */}
            {vistaActual === 'movimientos' && permisos.puede_ver_movimientos && (
              <MovimientosView
                movimientos={movimientos}
                participantes={participantes}
                cicloActivo={cicloActivo}
                onNuevoMovimiento={handleNuevoMovimientoSegunCiclo}
                onVerDetalle={(m) => setDetalleMov(m)}
                onEditar={(m) => {
                  if (permisos.puede_gestionar_usuarios || permisos.puede_ganar || permisos.puede_comprar) {
                    setMovAEditar(m)
                  } else {
                    mostrarAviso({
                      tipo: 'alerta',
                      titulo: 'Permiso Requerido',
                      mensaje: 'No tienes permisos para editar movimientos.',
                    })
                  }
                }}
                onAnular={(m) => {
                  if (permisos.puede_gestionar_usuarios || permisos.puede_ganar) {
                    setMovAAnular(m)
                  } else {
                    mostrarAviso({
                      tipo: 'alerta',
                      titulo: 'Permiso Requerido',
                      mensaje: 'Solo los administradores pueden anular movimientos.',
                    })
                  }
                }}
              />
            )}

            {/* Cierre & Reportes WhatsApp */}
            {vistaActual === 'cierre' && permisos.puede_ver_cierre && (
              <CierrePeriodoView
                movimientos={movimientos}
                participantes={participantes}
                ciclosFlujo={ciclosFlujo}
                usuarioActual={usuarioActual}
                tableFlujoMissing={tableFlujoMissing}
                onCrearCicloFlujo={async (ciclo) => {
                  await DataService.addCicloFlujo(ciclo)
                  setCiclosFlujo((prev) => [ciclo, ...prev])
                  setTableFlujoMissing(false)
                }}
                onActualizarCicloFlujo={async (ciclo) => {
                  await DataService.updateCicloFlujo(ciclo)
                  setCiclosFlujo((prev) =>
                    prev.map((c) => (c.id === ciclo.id ? ciclo : c))
                  )
                }}
                onEliminarCicloFlujo={async (id) => {
                  await DataService.deleteCicloFlujo(id)
                  setCiclosFlujo((prev) => prev.filter((c) => c.id !== id))
                }}
              />
            )}

            {/* Participantes y Roles: Solo Administrador (José Luis) */}
            {vistaActual === 'participantes' && permisos.puede_gestionar_usuarios && (
              <ParticipantesView
                participantes={participantes}
                roles={roles}
                onActualizarParticipante={handleActualizarParticipante}
                onCrearParticipante={handleCrearParticipante}
                onGuardarRoles={handleGuardarRoles}
              />
            )}

            {/* Config. Reparto: Solo Administrador (José Luis) */}
            {vistaActual === 'config' && permisos.puede_config_reparto && (
              <ConfiguracionView
                configs={configs}
                participantes={participantes}
                conectadoSupabase={conectadoSupabase}
                mensajeSupabase={mensajeSupabase}
                onGuardarConfig={handleGuardarConfig}
                onRecargarTodo={cargarDatos}
                onVerificarConexion={cargarDatos}
                onVaciarMovimientos={handleVaciarMovimientos}
              />
            )}
          </main>

          <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 print:hidden mb-16 md:mb-0">
            <p>
              Máquina Expendedora • Conectado como {usuarioActual.nombre} ({usuarioActual.rol})
            </p>
          </footer>

          {/* Navegación Móvil Inferior Fija */}
          <MobileBottomNav
            vistaActual={vistaActual}
            setVistaActual={setVistaActual}
            permisos={permisos}
            cicloActivo={cicloActivo}
            onNuevoMovimiento={handleNuevoMovimientoSegunCiclo}
            onVolverInicio={() => setModoAdmin(false)}
          />
        </div>
      )}

      {/* Modales Compartidos */}
      <RegistrarMovimientoModal
        isOpen={modalRegistroAbierto}
        tipoInicial={tipoModalInicial}
        bloquearTipo={Boolean(cicloActivo)}
        onClose={() => setModalRegistroAbierto(false)}
        participantes={participantes}
        usuarioActual={usuarioActual}
        onMovimientoGuardado={handleMovimientoGuardado}
      />

      <DetalleMovimientoModal
        movimiento={detalleMov}
        onClose={() => setDetalleMov(null)}
        participantes={participantes}
        usuarioActual={usuarioActual}
        onCambiarEstadoAporte={handleCambiarEstadoAporte}
      />

      <AnularMovimientoModal
        movimiento={movAAnular}
        onClose={() => setMovAAnular(null)}
        onConfirmarAnulacion={handleConfirmarAnulacion}
      />

      <EditarMovimientoModal
        isOpen={Boolean(movAEditar)}
        movimiento={movAEditar}
        movimientoSobranteVinculado={
          movAEditar?.movimiento_sobrante_repartido_id
            ? movimientos.find((m) => m.id === movAEditar.movimiento_sobrante_repartido_id)
            : undefined
        }
        onClose={() => setMovAEditar(null)}
        participantes={participantes}
        configs={configs}
        onGuardarEdicion={handleMovimientoActualizado}
      />

      {/* Modal Registrar Foto de la Máquina */}
      <RegistrarFotoModal
        isOpen={modalFotoAbierto}
        onClose={() => setModalFotoAbierto(false)}
        usuarioActual={usuarioActual}
        onFotoGuardada={handleFotoGuardada}
      />

      {/* Modal Galería de Fotos de la Máquina */}
      <GaleriaFotosModal
        isOpen={modalGaleriaAbierto}
        onClose={() => setModalGaleriaAbierto(false)}
        fotos={fotosMaquina}
        participantes={participantes}
        usuarioActual={usuarioActual}
        permisos={permisos}
        onAbrirNuevaFoto={abrirRegistroFotoMaquina}
        onEliminarFoto={handleEliminarFotoMaquina}
      />

      {/* Modal Detalle y Arqueo de Caja */}
      <DetalleCajaModal
        isOpen={modalCajaAbierto}
        onClose={() => setModalCajaAbierto(false)}
        movimientos={movimientos}
        participantes={participantes}
        onCambiarEstadoAporte={handleCambiarEstadoAporte}
        onAbrirModalDevolucion={() => setModalDevolucionAbierto(true)}
        onVerDetalleMovimiento={(m) => {
          setModalCajaAbierto(false)
          setDetalleMov(m)
        }}
      />

      {/* Modal Devolución de Aportes a Socios (Múltiples socios y fotos opcionales) */}
      <ModalDevolucionAportes
        isOpen={modalDevolucionAbierto}
        onClose={() => setModalDevolucionAbierto(false)}
        movimientos={movimientos}
        participantes={participantes}
        usuarioActual={usuarioActual}
        onGuardarDevolucion={handleGuardarDevolucion}
        onActualizarDeuda={handleActualizarDeuda}
      />

      {/* Modal Iniciar Ciclo de Máquina (Foto ANTES obligatoria + Elección de Ruta) */}
      <IniciarCicloModal
        isOpen={modalIniciarCicloAbierto}
        onClose={() => setModalIniciarCicloAbierto(false)}
        usuarioActual={usuarioActual}
        onIniciarCiclo={async (datos) => {
          await handleIniciarCiclo(datos)
          setModalIniciarCicloAbierto(false)
        }}
      />

      {/* Modal Cerrar Abastecimiento (Foto DESPUÉS de vitrina llena) */}
      <CerrarAbastecimientoModal
        isOpen={modalCerrarAbastAbierto}
        onClose={() => setModalCerrarAbastAbierto(false)}
        ciclo={cicloActivo}
        movimientoCompra={movimientos.find(
          (m) =>
            cicloActivo &&
            (m.ciclo_id === cicloActivo.id || cicloActivo.movimiento_ids?.includes(m.id))
        )}
        usuarioActual={usuarioActual}
        onCerrarAbastecimiento={async (datos) => {
          await handleCerrarAbastecimiento(datos)
          setModalCerrarAbastAbierto(false)
        }}
      />

      {/* Modal Detalle de Ciclo (Comparativa Antes/Después y Auditoría) */}
      <DetalleCicloModal
        isOpen={Boolean(detalleCicloSeleccionado)}
        onClose={() => setDetalleCicloSeleccionado(null)}
        ciclo={detalleCicloSeleccionado}
        movimientos={movimientos}
        participantes={participantes}
        onVerMovimiento={(m) => {
          setDetalleCicloSeleccionado(null)
          setDetalleMov(m)
        }}
        onEditarCiclo={(c) => setCicloAEditar(c)}
        onEliminarCiclo={(c) => setCicloAEliminar(c)}
      />

      {/* Modal Editar Ciclo (con recálculo de movimientos vinculados) */}
      <EditarCicloModal
        isOpen={Boolean(cicloAEditar)}
        onClose={() => setCicloAEditar(null)}
        ciclo={cicloAEditar}
        movimientos={movimientos}
        participantes={participantes}
        configs={configs}
        onGuardarEdicion={handleGuardarEdicionCiclo}
      />

      {/* Modal Eliminar Ciclo (con borrado en cascada) */}
      <EliminarCicloModal
        isOpen={Boolean(cicloAEliminar)}
        onClose={() => setCicloAEliminar(null)}
        ciclo={cicloAEliminar}
        movimientos={movimientos}
        onConfirmarEliminacion={handleConfirmarEliminacionCiclo}
      />

      {/* Modal Aviso / Notificaciones Elegantes (Reemplazo nativo de alert()) */}
      <ModalAviso
        data={modalAvisoData}
        onClose={() => setModalAvisoData(null)}
      />
    </>
  )
}

export default App
