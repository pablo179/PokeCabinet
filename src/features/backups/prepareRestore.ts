import { consolidate, norm, type Inventory } from '../inventory/model.ts'
import { parseBackupJSON, BackupValidationError } from './parseBackup.ts'
import { backupMessages } from './backupMessages.ts'

export async function prepareRestore(file: File, state: Inventory) {
  let text: string
  try {
    text = await file.text()
  } catch (error) {
    if (
      error instanceof DOMException &&
      ['NotReadableError', 'NotFoundError', 'SecurityError'].includes(error.name)
    )
      return {
        error:
          'No se pudo abrir el archivo. Comprueba que esté disponible y vuelve a seleccionarlo.',
      } as const
    throw error
  }
  try {
    const { scope, totalQuantity, groups, rows } = parseBackupJSON(text)
    const single = scope === 'group' ? groups[0].name : undefined
    if (single && state.groups.some((g) => norm(g.name) === norm(single)))
      return {
        error: 'Ya existe un grupo con ese nombre. No se importó para evitar duplicar copias.',
      } as const
    const next: Inventory = single
      ? {
          ...state,
          groups: [...state.groups, ...groups],
          rows: consolidate([...state.rows, ...rows]),
        }
      : { ...state, groups, rows, prefs: {} }
    return {
      next,
      single,
      groups: groups.length,
      quantity: totalQuantity,
      name: file.name,
    } as const
  } catch (error) {
    if (error instanceof BackupValidationError)
      return { error: backupMessages[error.code] + ' No se modificó el inventario.' } as const
    throw error
  }
}
