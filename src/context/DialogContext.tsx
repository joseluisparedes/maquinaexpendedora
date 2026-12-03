import React, { createContext, useCallback, useContext, useRef, useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { ModalAviso, type ModalAvisoData } from '../components/ModalAviso'

export interface OpcionesConfirmar {
  tipo?: 'alerta' | 'error' | 'info'
  titulo: string
  mensaje: string
  detalle?: string
  textoConfirmar?: string
  textoCancelar?: string
  esPeligroso?: boolean
}

interface DialogContextValue {
  mostrarAviso: (opciones: Omit<ModalAvisoData, 'isOpen'>) => void
  confirmar: (opciones: OpcionesConfirmar) => Promise<boolean>
}

const DialogContext = createContext<DialogContextValue | null>(null)

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [avisoActual, setAvisoActual] = useState<ModalAvisoData | null>(null)
  const resolverRef = useRef<((resultado: boolean) => void) | null>(null)

  const cerrar = useCallback(() => {
    setAvisoActual(null)
    if (resolverRef.current) {
      const resolver = resolverRef.current
      resolverRef.current = null
      resolver(false)
    }
  }, [])

  const mostrarAviso = useCallback((opciones: Omit<ModalAvisoData, 'isOpen'>) => {
    if (resolverRef.current) {
      const resolver = resolverRef.current
      resolverRef.current = null
      resolver(false)
    }
    setAvisoActual({
      ...opciones,
      isOpen: true,
    })
  }, [])

  const confirmar = useCallback((opciones: OpcionesConfirmar): Promise<boolean> => {
    if (resolverRef.current) {
      const prev = resolverRef.current
      resolverRef.current = null
      prev(false)
    }

    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
      const esPeligroso = opciones.esPeligroso ?? opciones.tipo === 'error'
      setAvisoActual({
        isOpen: true,
        tipo: opciones.tipo ?? (esPeligroso ? 'error' : 'alerta'),
        titulo: opciones.titulo,
        mensaje: opciones.mensaje,
        detalle: opciones.detalle,
        textoBotonCerrar: opciones.textoCancelar || 'Cancelar',
        accionPrincipal: {
          texto: opciones.textoConfirmar || 'Confirmar',
          variante: esPeligroso ? 'peligro' : 'primario',
          icono: esPeligroso ? <Trash2 className="w-4 h-4" /> : <Check className="w-4 h-4" />,
          onClick: () => {
            if (resolverRef.current) {
              const resolver = resolverRef.current
              resolverRef.current = null
              resolver(true)
            }
          },
        },
      })
    })
  }, [])

  return (
    <DialogContext.Provider value={{ mostrarAviso, confirmar }}>
      {children}
      <ModalAviso data={avisoActual} onClose={cerrar} />
    </DialogContext.Provider>
  )
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext)
  if (!ctx) {
    throw new Error('useDialog debe usarse dentro de un DialogProvider')
  }
  return ctx
}
