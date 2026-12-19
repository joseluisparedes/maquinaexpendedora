import React from 'react'
import {
  Coins,
  LayoutDashboard,
  ReceiptText,
  Users,
  Settings,
  FileSpreadsheet,
  Wallet,
  RefreshCw,
  PlusCircle,
  ArrowLeft,
  Camera,
  LogOut,
  Bell,
  Sparkles,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react'
import type { CicloMaquina, Participante, PermisosRol } from '../types'
import { formatearMoneda } from '../utils/calculations'

interface NavbarProps {
  vistaActual: 'dashboard' | 'movimientos' | 'ciclos' | 'participantes' | 'config' | 'cierre'
  setVistaActual: (v: 'dashboard' | 'movimientos' | 'ciclos' | 'participantes' | 'config' | 'cierre') => void
  saldoCaja: number
  conectadoSupabase: boolean
  usuarioActual: Participante
  permisos: PermisosRol
  cicloActivo?: CicloMaquina | null
  onNuevoMovimiento: () => void
  onAbrirFotoMaquina: () => void
  onAbrirDetalleCaja?: () => void
  cantidadAportesPendientes?: number
  montoAportesPendientes?: number
  onAbrirDevolucionAportes?: () => void
  onReset: () => void
  onVolverInicio: () => void
  onCerrarSesion: () => void
}

export const Navbar: React.FC<NavbarProps> = ({
  vistaActual,
  setVistaActual,
  saldoCaja,
  conectadoSupabase,
  usuarioActual,
  permisos,
  cicloActivo,
  onNuevoMovimiento,
  onAbrirFotoMaquina,
  onAbrirDetalleCaja,
  cantidadAportesPendientes = 0,
  montoAportesPendientes = 0,
  onAbrirDevolucionAportes,
  onReset,
  onVolverInicio,
  onCerrarSesion,
}) => {
  // Solo se muestran las pestañas a las que el rol tiene permiso explícito
  const tabs = [
    {
      id: 'dashboard' as const,
      label: 'Dashboard',
      icon: LayoutDashboard,
      visible: permisos.puede_ver_dashboard,
    },
    {
      id: 'movimientos' as const,
      label: 'Movimientos',
      icon: ReceiptText,
      visible: permisos.puede_ver_movimientos,
    },
    {
      id: 'ciclos' as const,
      label: 'Ciclos de Máquina',
      icon: Sparkles,
      visible: permisos.puede_ver_movimientos || permisos.puede_foto_maquina,
    },
    {
      id: 'cierre' as const,
      label: 'Cierre & Reportes',
      icon: FileSpreadsheet,
      visible: permisos.puede_ver_cierre,
    },
    {
      id: 'participantes' as const,
      label: 'Personas & Roles',
      icon: Users,
      visible: permisos.puede_gestionar_usuarios, // Solo Administrador
    },
    {
      id: 'config' as const,
      label: 'Configuración General',
      icon: Settings,
      visible: permisos.puede_config_reparto, // Solo Administrador
    },
  ].filter((t) => t.visible)

  const mostrarFinanzas = permisos.puede_ganar || permisos.puede_comprar || permisos.puede_ver_dashboard

  return (
    <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200/80 sticky top-0 z-30 pt-safe">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-14 sm:h-16">
          {/* Logo & Marca con botón Volver al Inicio Rápido */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onVolverInicio}
              className="w-8 h-8 sm:w-auto sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all shrink-0"
              title="Volver a la pantalla de botones rápidos"
              aria-label="Volver al inicio"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Inicio</span>
            </button>

            <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-xs shrink-0">
              <Coins className="w-4 h-4 sm:w-5 sm:h-5" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                  conectadoSupabase ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
                title={conectadoSupabase ? 'Conectado a Supabase' : 'Modo local'}
              />
            </div>

            <span className="font-bold text-slate-900 tracking-tight text-xs sm:text-base truncate">
              Máquina Expendedora
            </span>
          </div>

          {/* Saldo de Caja, Acciones Rápidas y Usuario */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {mostrarFinanzas && (
              <button
                type="button"
                onClick={onAbrirDetalleCaja}
                className="flex items-center gap-1.5 bg-emerald-50/90 hover:bg-emerald-100 active:scale-95 border border-emerald-200/80 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl transition-all cursor-pointer"
                title="Haz clic para ver el detalle de la caja y sus movimientos"
              >
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                <div className="text-right">
                  <p className="hidden sm:block text-[9px] uppercase font-bold text-emerald-700 tracking-wider leading-none">
                    Caja
                  </p>
                  <p className="text-[11px] sm:text-sm font-bold text-emerald-800 tabular-nums leading-tight">
                    {formatearMoneda(saldoCaja)}
                  </p>
                </div>
              </button>
            )}

            {/* Campanita de Notificación de Aportes Pendientes */}
            {mostrarFinanzas && (
              <button
                type="button"
                onClick={onAbrirDevolucionAportes}
                className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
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
                <Bell className={`w-4 h-4 ${cantidadAportesPendientes > 0 ? 'text-amber-700' : ''}`} />
                {cantidadAportesPendientes > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 px-0.5 items-center justify-center rounded-full bg-rose-600 text-[9px] font-black text-white">
                    {cantidadAportesPendientes}
                  </span>
                )}
              </button>
            )}

            {/* Botón Foto Máquina solo para operador */}
            {permisos.puede_foto_maquina && !permisos.puede_ganar && !permisos.puede_comprar && (
              <button
                type="button"
                onClick={onAbrirFotoMaquina}
                className="inline-flex items-center gap-1 w-8 h-8 sm:w-auto sm:px-3 sm:py-1.5 justify-center bg-cyan-600 hover:bg-cyan-700 active:scale-95 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                title="Tomar o subir foto de la máquina"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden md:inline">Foto Máquina</span>
              </button>
            )}

            {/* Botón Nuevo Movimiento contextual según el ciclo activo (en móvil ya existe el FAB inferior) */}
            {(permisos.puede_ganar || permisos.puede_comprar) && (
              <button
                type="button"
                onClick={onNuevoMovimiento}
                className={`hidden md:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer active:scale-95 ${
                  cicloActivo?.tipo === 'ABASTECIMIENTO'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : cicloActivo?.tipo === 'GANANCIA'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
                title={
                  cicloActivo
                    ? `Registrar movimiento para ciclo ${cicloActivo.codigo}`
                    : 'Registrar movimiento (requiere ciclo activo)'
                }
                aria-label="Nuevo movimiento"
              >
                {cicloActivo?.tipo === 'ABASTECIMIENTO' ? (
                  <>
                    <ShoppingBag className="w-4 h-4 stroke-[2.3]" />
                    <span className="hidden sm:inline">Comprar</span>
                  </>
                ) : cicloActivo?.tipo === 'GANANCIA' ? (
                  <>
                    <TrendingUp className="w-4 h-4 stroke-[2.3]" />
                    <span className="hidden sm:inline">Ganar</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span className="hidden sm:inline">Nuevo</span>
                  </>
                )}
              </button>
            )}

            {/* Badge de Usuario y Botón de Salir */}
            <div className="flex items-center gap-1.5 sm:pl-2 sm:border-l sm:border-slate-200">
              <div className="hidden lg:block text-right text-xs">
                <p className="font-bold text-slate-800 leading-tight">{usuarioActual.nombre}</p>
                <p className="text-[10px] text-slate-400 font-medium">{usuarioActual.rol}</p>
              </div>

              <button
                type="button"
                onClick={onCerrarSesion}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 active:scale-95 transition-all cursor-pointer"
                title={`Cerrar sesión de ${usuarioActual.nombre}`}
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs en Escritorio (filtradas por permisos de rol) */}
        {tabs.length > 0 && (
          <div className="hidden md:flex overflow-x-auto space-x-1 sm:space-x-4 border-t border-slate-100 py-2 scrollbar-none">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const activo = vistaActual === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setVistaActual(tab.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activo
                      ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${activo ? 'text-indigo-600' : 'text-slate-400'}`} />
                  {tab.label}
                </button>
              )
            })}

            {/* Botón vaciar movimientos solo para Administrador */}
            {permisos.puede_gestionar_usuarios && (
              <div className="ml-auto pl-2 flex items-center">
                <button
                  onClick={onReset}
                  title="Vaciar movimientos (Solo Admin)"
                  className="text-slate-400 hover:text-rose-600 p-1.5 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
