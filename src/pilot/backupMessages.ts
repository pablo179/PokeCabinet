import type { BackupErrorCode } from '../features/backups/parseBackup.ts'

export const backupMessages: Record<BackupErrorCode, string> = {
  INVALID_JSON:
    'El archivo no contiene JSON válido. Revisa la sintaxis o vuelve a exportar el respaldo.',
  UNSUPPORTED_FORMAT:
    'Formato no admitido. Selecciona un respaldo de grupo o de inventario de PokéCabinet o Cartadex.',
  UNSUPPORTED_VERSION: 'Versión no admitida. Usa un respaldo de la versión 2.',
  INVALID_GROUP:
    'Revisa los grupos y su configuración. Cada grupo necesita un nombre válido y un tipo y formato compatibles.',
  INVALID_CARD:
    'Revisa la lista de cartas. Comprueba el nombre, la expansión y el número de cada carta.',
  INVALID_LOCATION:
    'Revisa las ubicaciones. Cada carta debe estar en al menos un grupo del respaldo y conservar su número de carta.',
  INVALID_ENERGY:
    'Revisa las energías básicas. Cada tipo debe ser válido y pertenecer a un grupo del respaldo.',
  DUPLICATE_GROUP: 'Hay nombres de grupo repetidos. Asigna un nombre distinto a cada grupo.',
  DUPLICATE_CARD:
    'Hay cartas duplicadas. Reúne las copias de la misma expansión y número en un solo registro.',
  DUPLICATE_LOCATION:
    'Una carta repite el mismo grupo en sus ubicaciones. Suma las copias de ese grupo en una sola ubicación.',
  DUPLICATE_SETTINGS: 'Hay configuraciones repetidas. Deja una sola configuración por grupo.',
  DUPLICATE_ENERGY:
    'Una energía básica está repetida en el mismo grupo. Suma sus copias en una sola entrada.',
  INVALID_QUANTITY:
    'Usa números enteros para las cantidades y el total. Cada ubicación debe tener al menos una copia y cada energía entre 1 y 999999.',
  CARD_QUANTITY_MISMATCH:
    'La cantidad de una carta no coincide con la suma de sus ubicaciones. Revisa las copias por grupo.',
  TOTAL_MISMATCH:
    'El total del respaldo no coincide con las cantidades. Incluye las energías básicas solo al contar un grupo individual.',
}
