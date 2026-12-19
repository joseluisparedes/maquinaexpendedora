import React, { useMemo } from 'react'
import {
  Coins,
  TrendingUp,
  ShoppingBag,
  ArrowRight,
  Wallet,
  FileSpreadsheet,
  Clock,
  Camera,
  LogOut,
  ReceiptText,
  Images,
  Settings,
  Bell,
} from 'lucide-react'
import type { CicloMaquina, FotoMaquina, Movimiento, Participante, PermisosRol } from '../types'
import { formatearMoneda } from '../utils/calculations'
import { TarjetaCicloActivo } from './TarjetaCicloActivo'

interface PantallaInicioMovilProps {
  saldoCaja: number
  conectadoSupabase: boolean
  movimientos: Movimiento[]
  fotosMaquina: FotoMaquina[]
  ciclos?: CicloMaquina[]
  usuarioActual: Participante
  permisos: PermisosRol
  onAbrirGanar: () => void
  onAbrirComprar: () => void
  onAbrirFotoMaquina: () => void
  onAbrirGaleriaFotos: () => void
  onIngresarSistema: () => void
  onIrAConfiguracion: () => void
  onCerrarSesion: () => void
  onIrACierre: () => void
  onVerDetalle: (m: Movimiento) => void
  onAbrirDetalleCaja?: () => void
  cantidadAportesPendientes?: number
  montoAportesPendientes?: number
  onAbrirDevolucionAportes?: () => void
  onAbrirIniciarCiclo?: () => void
  onAbrirCerrarAbastecimiento?: () => void
  onVerDetalleCiclo?: (c: CicloMaquina) => void
  onCancelarCiclo?: (cicloId: string) => Promise<void>
  onEditarCiclo?: (c: CicloMaquina) => void
  onEliminarCiclo?: (c: CicloMaquina) => void
}

export const PantallaInicioMovil: React.FC<PantallaInicioMovilProps> = ({
  saldoCaja,
  conectadoSupabase,
  movimientos,
  fotosMaquina,
  ciclos = [],
  usuarioActual,
  permisos,
  onAbrirGanar,
  onAbrirComprar,
  onAbrirFotoMaquina,
  onAbrirGaleriaFotos,
  onIngresarSistema,
  onIrAConfiguracion,
  onCerrarSesion,
  onIrACierre,
  onVerDetalle,
  onAbrirDetalleCaja,
  cantidadAportesPendientes = 0,
  montoAportesPendientes = 0,
  onAbrirDevolucionAportes,
  onAbrirIniciarCiclo,
  onAbrirCerrarAbastecimiento,
  onVerDetalleCiclo,
  onCancelarCiclo,
  onEditarCiclo,
  onEliminarCiclo,
}) => {
  const ultimosMovimientos = movimientos.slice(0, 3)
  const esOperador = !permisos.puede_ganar && !permisos.puede_comprar && permisos.puede_foto_maquina
  const esDuenoLocal = !permisos.puede_ganar && !permisos.puede_comprar && !permisos.puede_foto_maquina && permisos.puede_ver_movimientos
  const cicloActivo = useMemo(() => ciclos?.find((c) => c.estado !== 'CERRADO') || null, [ciclos])

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col font-sans">
      {/* Barra Superior limpia y compacta */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200/80 sticky top-0 z-20 pt-safe">
        <div className="max-w-md mx-auto px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shrink-0 shadow-xs">
              <Coins className="w-4 h-4" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                  conectadoSupabase ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
                title={conectadoSupabase ? 'Conectado a la nube' : 'Modo local'}
              />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-slate-900 text-xs tracking-tight block truncate">
                Máquina Expendedora
              </span>
              <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                <span className="font-semibold text-slate-700 truncate">{usuarioActual.nombre}</span>
                <span className="text-slate-400 shrink-0">
                  · {usuarioActual.rol === 'Administrador' ? 'Admin' : usuarioActual.rol}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {/* Campanita de Notificación de Devoluciones Pendientes */}
            {(permisos.puede_ganar || permisos.puede_comprar || permisos.puede_gestionar_usuarios) && (
              <button
                type="button"
                onClick={onAbrirDevolucionAportes}
                className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                  cantidadAportesPendientes > 0
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
                title={
                  cantidadAportesPendientes > 0
                    ? `Tienes ${cantidadAportesPendientes} aporte(s) pendiente(s) por devolver (+${formatearMoneda(montoAportesPendientes)})`
                    : 'Sin aportes pendientes por devolver'
                }
                aria-label="Notificaciones de aportes"
              >
                <Bell className={`w-4 h-4 ${cantidadAportesPendientes > 0 ? 'text-amber-800' : ''}`} />
                {cantidadAportesPendientes > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 px-0.5 items-center justify-center rounded-full bg-rose-600 text-[9px] font-black text-white">
                    {cantidadAportesPendientes}
                  </span>
                )}
              </button>
            )}

            {/* Si es Admin, acceso directo a Configuración General */}
            {permisos.puede_config_reparto && (
              <button
                type="button"
                onClick={onIrAConfiguracion}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-purple-700 bg-purple-50/80 hover:bg-purple-100 active:scale-95 transition-all cursor-pointer"
                title="Configuración General (Repartos, Glosas, Respaldos)"
                aria-label="Configuración General"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {/* Si tiene acceso a dashboard/movimientos/cierre, mostrar Ingresar al Sistema */}
            {(permisos.puede_ver_dashboard || permisos.puede_ver_movimientos || permisos.puede_gestionar_usuarios) && (
              <button
                type="button"
                onClick={onIngresarSistema}
                className="h-8 inline-flex items-center gap-1 px-2.5 ml-0.5 bg-indigo-50 hover:bg-indigo-100 active:scale-95 text-indigo-700 font-bold text-[11px] rounded-xl transition-all cursor-pointer"
                title="Acceder a más opciones del sistema"
              >
                <span>{esDuenoLocal ? 'Movimientos' : 'Sistema'}</span>
                <ArrowRight className="w-3 h-3 text-indigo-600" />
              </button>
            )}

            {/* Botón Cerrar Sesión */}
            <button
              type="button"
              onClick={onCerrarSesion}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 active:scale-95 transition-all cursor-pointer"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Contenedor Central Adaptado al Celular */}
      <main className="flex-1 max-w-md w-full mx-auto px-4 py-3.5 flex flex-col space-y-3.5">
        {/* CASO 1: OPERADOR DE MÁQUINA (ROSITA) */}
        {esOperador ? (
          <div className="space-y-4 my-auto">
            {cicloActivo ? (
              <div className="space-y-3">
                <TarjetaCicloActivo
                  ciclo={cicloActivo}
                  movimientos={movimientos}
                  usuarioActual={usuarioActual}
                  onVerDetalleCiclo={onVerDetalleCiclo}
                  onCancelarCiclo={onCancelarCiclo}
                  onEditarCiclo={onEditarCiclo}
                  onEliminarCiclo={onEliminarCiclo}
                />

                {cicloActivo.tipo === 'ABASTECIMIENTO' ? (
                  cicloActivo.estado === 'EN_PROCESO' ? (
                    <button
                      onClick={onAbrirCerrarAbastecimiento}
                      className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-5 rounded-3xl shadow-lg hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer border border-emerald-400/30"
                    >
                      <div className="flex items-center gap-4 text-left">
                        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0">
                          <Camera className="w-8 h-8 stroke-[2.3]" />
                        </div>
                        <div>
                          <span className="text-xl font-black tracking-tight block">
                            FOTO DESPUÉS
                          </span>
                          <span className="text-xs text-emerald-100 font-medium">
                            📸 Cerrar ciclo con vitrina llena
                          </span>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    </button>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 rounded-3xl p-4 text-center space-y-1.5 shadow-2xs">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                        Paso 2: Compra en Curso
                      </span>
                      <p className="text-xs font-bold text-slate-800">
                        Esperando que los socios registren la compra
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Una vez registrada la compra por un socio, se habilitará aquí el botón para subir la foto final y cerrar el ciclo.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-4 text-center space-y-1.5 shadow-2xs">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      Ruta de Ganancia en Curso
                    </span>
                    <p className="text-xs font-bold text-slate-800">
                      Esperando recaudación y reparto
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Los socios registrarán el arqueo y se repartirá automáticamente la ganancia.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm text-center space-y-2">
                  <span className="text-xs font-bold text-cyan-700 bg-cyan-50 px-3 py-1 rounded-full border border-cyan-200 uppercase tracking-wider">
                    Operación de Máquina
                  </span>
                  <h2 className="text-lg font-black text-slate-900 mt-2">
                    Iniciar Nuevo Ciclo
                  </h2>
                  <p className="text-xs text-slate-500">
                    Toma la foto obligatoria ANTES de tocar la máquina y selecciona si vas a abastecer o recaudar dinero.
                  </p>
                </div>

                {/* BOTÓN GIGANTE: INICIAR CICLO */}
                <button
                  onClick={onAbrirIniciarCiclo || onAbrirFotoMaquina}
                  className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white p-6 rounded-3xl shadow-lg shadow-indigo-200/50 hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer border border-indigo-400/30"
                >
                  <div className="flex items-center gap-4 text-left">
                    <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0">
                      <Camera className="w-9 h-9 stroke-[2.3]" />
                    </div>
                    <div>
                      <span className="text-2xl font-black tracking-tight block">
                        INICIAR CICLO
                      </span>
                      <span className="text-xs text-indigo-100 font-medium">
                        📸 Foto Antes + Elegir Ruta
                      </span>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                </button>
              </div>
            )}
          </div>
        ) : esDuenoLocal ? (
          /* CASO 2: DUEÑO DEL LOCAL (ELSA) - SOLO TIENE ACCESO A LOS MOVIMIENTOS */
          <div className="space-y-4 my-auto">
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm text-center space-y-2">
              <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 uppercase tracking-wider">
                Rol: Dueño del local
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-2">
                Historial de Movimientos
              </h2>
              <p className="text-xs text-slate-500">
                Consulta el registro de compras de mercadería y recaudaciones del punto de venta.
              </p>
            </div>

            {/* Botón Gigante: Ver Todos los Movimientos */}
            <button
              onClick={onIngresarSistema}
              className="w-full bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 text-white p-6 rounded-3xl shadow-lg shadow-indigo-200/50 hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer border border-indigo-400/30"
            >
              <div className="flex items-center gap-4 text-left">
                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0">
                  <ReceiptText className="w-9 h-9 stroke-[2.3]" />
                </div>
                <div>
                  <span className="text-2xl font-black tracking-tight block">
                    MOVIMIENTOS
                  </span>
                  <span className="text-xs text-indigo-100 font-medium">
                    Ver detalle completo ({movimientos.length})
                  </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white">
                <ArrowRight className="w-5 h-5" />
              </div>
            </button>

            {/* Listado de Últimos Movimientos para el Dueño del Local */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-2">
                <Clock className="w-3 h-3 text-slate-400" />
                Últimos Registros
              </span>

              {ultimosMovimientos.length === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-3">
                  No hay movimientos registrados actualmente.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {ultimosMovimientos.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => onVerDetalle(m)}
                      className="py-2.5 flex items-center justify-between cursor-pointer hover:bg-slate-50 rounded-lg px-1 transition-colors"
                    >
                      <div>
                        <p className="font-bold text-slate-800 truncate max-w-[200px]">
                          {m.descripcion || m.codigo}
                        </p>
                        <p className="text-[10px] text-slate-400">{m.fecha} • {m.tipo}</p>
                      </div>
                      <span
                        className={`font-black ${
                          m.tipo === 'GANAR' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {m.tipo === 'GANAR'
                          ? `+${formatearMoneda(m.monto_ganado || 0)}`
                          : formatearMoneda(m.total_gastado || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* CASO 3: SOCIOS INVERSIONISTAS Y ADMINISTRADOR */
          <>
            {/* Tarjeta de Saldo en Caja */}
            <div
              onClick={onAbrirDetalleCaja}
              role={onAbrirDetalleCaja ? 'button' : undefined}
              tabIndex={onAbrirDetalleCaja ? 0 : undefined}
              className={`bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-4 text-white shadow-sm relative overflow-hidden transition-all border border-indigo-500/20 ${
                onAbrirDetalleCaja
                  ? 'cursor-pointer hover:border-indigo-400/60 active:scale-[0.98] group'
                  : ''
              }`}
              title={onAbrirDetalleCaja ? 'Toca para ver el detalle y arqueo de caja' : undefined}
            >
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-200/90 flex items-center gap-1.5">
                    Saldo disponible en caja
                    {onAbrirDetalleCaja && (
                      <span className="text-[10px] text-indigo-300/90 font-medium group-hover:text-white transition-colors">
                        · Ver detalle ›
                      </span>
                    )}
                  </span>
                  <p className="text-[28px] leading-tight font-black tracking-tight text-white mt-0.5 tabular-nums">
                    {formatearMoneda(saldoCaja)}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center text-emerald-400 shrink-0 group-hover:scale-105 transition-transform">
                  <Wallet className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* SECCIÓN DEL CICLO ACTIVO */}
            {cicloActivo ? (
              <div className="space-y-3">
                <TarjetaCicloActivo
                  ciclo={cicloActivo}
                  movimientos={movimientos}
                  usuarioActual={usuarioActual}
                  onVerDetalleCiclo={onVerDetalleCiclo}
                  onCancelarCiclo={onCancelarCiclo}
                  onEditarCiclo={onEditarCiclo}
                  onEliminarCiclo={onEliminarCiclo}
                />

                {/* BOTÓN DE ACCIÓN PRINCIPAL DEL CICLO */}
                {cicloActivo.tipo === 'ABASTECIMIENTO' && (
                  cicloActivo.estado === 'INICIADO' ? (
                    permisos.puede_comprar && (
                      <button
                        type="button"
                        onClick={onAbrirComprar}
                        className="w-full bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-white p-4 rounded-2xl shadow-sm hover:shadow-md active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 text-left">
                          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0">
                            <ShoppingBag className="w-6 h-6 stroke-[2.3]" />
                          </div>
                          <div>
                            <span className="text-lg font-black tracking-tight block leading-tight">
                              COMPRAR
                            </span>
                            <span className="text-xs text-amber-50/90 font-medium">
                              Registrar compra del ciclo
                            </span>
                          </div>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </button>
                    )
                  ) : (
                    <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-3.5 text-center space-y-0.5">
                      <p className="text-xs font-bold text-amber-900">
                        ✓ Compra registrada
                      </p>
                      <p className="text-[11px] text-amber-800/80">
                        Esperando foto final de la operadora para cerrar el ciclo.
                      </p>
                    </div>
                  )
                )}

                {cicloActivo.tipo === 'GANANCIA' && permisos.puede_ganar && (
                  <button
                    type="button"
                    onClick={onAbrirGanar}
                    className="w-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 text-white p-4 rounded-2xl shadow-sm hover:shadow-md active:scale-[0.98] transition-all flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 text-left">
                      <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0">
                        <TrendingUp className="w-6 h-6 stroke-[2.3]" />
                      </div>
                      <div>
                        <span className="text-lg font-black tracking-tight block leading-tight">
                          GANAR
                        </span>
                        <span className="text-xs text-emerald-50/90 font-medium">
                          Registrar recaudación del ciclo
                        </span>
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </button>
                )}
                {/* Contexto exclusivo del ciclo abierto (si existe) */}
                {cicloActivo.observaciones_antes?.trim() && (
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Nota de inicio · {cicloActivo.iniciado_por_nombre || 'Operadora'}
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {cicloActivo.observaciones_antes}
                    </p>
                  </div>
                )}

                {cicloActivo.movimiento_ids && cicloActivo.movimiento_ids.length > 0 && (() => {
                  const movsCiclo = movimientos.filter((m) =>
                    cicloActivo.movimiento_ids?.includes(m.id)
                  )
                  if (movsCiclo.length === 0) return null
                  return (
                    <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                        Registrado en este ciclo
                      </span>
                      <div className="divide-y divide-slate-100 text-xs">
                        {movsCiclo.map((m) => (
                          <div
                            key={m.id}
                            onClick={() => onVerDetalle(m)}
                            role="button"
                            tabIndex={0}
                            className="py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 active:bg-slate-100 rounded-lg px-1.5 -mx-1.5 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 truncate">
                                {m.descripcion || m.codigo}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {m.fecha} · {m.tipo}
                              </p>
                            </div>
                            <span
                              className={`font-bold shrink-0 tabular-nums ${
                                m.tipo === 'GANAR' ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {m.tipo === 'GANAR'
                                ? `+${formatearMoneda(m.monto_ganado || 0)}`
                                : formatearMoneda(m.total_gastado || 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>
            ) : (
              /* ESTADO SIN CICLO ACTIVO: MODO CONSULTA */
              <>
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 text-center space-y-2 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">
                      Sin ciclo activo
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 max-w-xs mx-auto leading-relaxed">
                      En espera de que la operadora inicie el ciclo con la foto previa.
                    </p>
                  </div>
                </div>

                {/* Accesos Rápidos: Galería y Cierre */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onAbrirGaleriaFotos}
                    className="py-3 px-3.5 rounded-2xl bg-white border border-slate-200/90 hover:border-slate-300 active:scale-[0.98] text-slate-700 text-xs font-semibold flex items-center justify-between transition-all shadow-2xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Images className="w-4 h-4 text-cyan-600 shrink-0" />
                      Fotos ({fotosMaquina.length})
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {permisos.puede_ver_cierre && (
                    <button
                      type="button"
                      onClick={onIrACierre}
                      className="py-3 px-3.5 rounded-2xl bg-white border border-slate-200/90 hover:border-slate-300 active:scale-[0.98] text-slate-700 text-xs font-semibold flex items-center justify-between transition-all shadow-2xs cursor-pointer"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileSpreadsheet className="w-4 h-4 text-indigo-600 shrink-0" />
                        Cierre WhatsApp
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  )}
                </div>

                {/* Movimientos Recientes */}
                {permisos.puede_ver_movimientos && (
                  <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Recientes
                      </span>
                      <button
                        type="button"
                        onClick={onIngresarSistema}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 active:scale-95 transition-all cursor-pointer"
                      >
                        Ver todos ({movimientos.length}) ›
                      </button>
                    </div>

                    {ultimosMovimientos.length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-2">
                        Sin movimientos registrados aún.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {ultimosMovimientos.map((m) => (
                          <div
                            key={m.id}
                            onClick={() => onVerDetalle(m)}
                            role="button"
                            tabIndex={0}
                            className="py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 active:bg-slate-100 rounded-lg px-1.5 -mx-1.5 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 truncate">
                                {m.descripcion || m.codigo}
                              </p>
                              <p className="text-[11px] text-slate-400">{m.fecha} · {m.tipo}</p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <span
                                className={`font-bold ${
                                  m.tipo === 'GANAR' ? 'text-emerald-700' : 'text-slate-900'
                                }`}
                              >
                                {m.tipo === 'GANAR'
                                  ? `+${formatearMoneda(m.monto_ganado || 0)}`
                                  : formatearMoneda(m.total_gastado || 0)}
                              </span>
                              {(m.monto_adicional || 0) > 0 && (
                                <div className="text-[10px] font-bold text-amber-700">
                                  +{formatearMoneda(m.monto_adicional || 0)} adicional
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Footer minimalista */}
      <footer className="text-center py-2.5 pb-safe text-[10px] text-slate-400">
        Máquina Expendedora · {usuarioActual.nombre}
      </footer>
    </div>
  )
}
