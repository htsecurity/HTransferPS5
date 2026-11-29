# Solución de problemas

**Español** · [English](TROUBLESHOOTING.md) · [HTransferPS5](../README.es.md)

## No aparece la PS5 en GarlicTransfer

1. Confirma que tu ordenador y la PS5 están encendidos y conectados a la misma red local. Una red de invitados puede aislar los dispositivos entre sí.
2. En las versiones de macOS con controles de red local, abre **Ajustes del Sistema → Privacidad y seguridad → Red local** y comprueba que GarlicTransfer tenga permiso. Si acabas de cambiarlo, cierra y vuelve a abrir GarlicTransfer. [Permitir acceso a la red local en macOS](https://support.apple.com/es-es/guide/mac-help/-mchl211c911f/mac)
3. Comprueba que la aplicación descargada procede de la página oficial de GarlicTransfer y corresponde a tu sistema. Si el error solo aparece al descubrir o transferir, revisa las notas de GarlicTransfer para tu sistema operativo y el software de la PS5. [Versiones de GarlicTransfer](https://github.com/earthonion/GarlicTransfer/releases)

En macOS, HTransferPS5 busca GarlicTransfer en `/Applications` y `~/Applications`, muestra la versión detectada y comprueba si su paquete incluye la declaración de uso de red local. Aunque falte la declaración, puedes abrir el paquete detectado desde HTransferPS5. El permiso efectivo se consulta en los ajustes del sistema.

## Falta la declaración de uso de red local

Prueba primero el instalador oficial de GarlicTransfer 0.4.5 o posterior. Para añadir la declaración al DMG oficial universal de la versión 0.4.5, ejecuta el script desde la carpeta del proyecto e indica dónde descargaste el archivo. [Descargas oficiales de la v0.4.5](https://github.com/earthonion/GarlicTransfer/releases/expanded_assets/v0.4.5)

```sh
scripts/prepare-garlictransfer-macos.sh "/ruta/al/GarlicTransfer-0.4.5-universal.dmg"
```

El script comprueba el SHA-256 publicado para ese DMG y prepara `GarlicTransfer.app` en una carpeta nueva `GarlicTransfer-prepared.*`. Si añade la declaración de uso de red local, actualiza la firma ad hoc de la copia y comprueba la firma resultante. Trabaja sobre una copia, conserva la cuarentena que aplique y te indica dónde está el paquete preparado. Si macOS permite abrir la copia, puedes instalarla desde Finder. Conserva el instalador original y cualquier instalación anterior con sus copias. [Abrir apps de forma segura en el Mac](https://support.apple.com/es-es/102445)

## GarlicTransfer, GarlicSaves y la biblioteca local

| Componente | Función |
| --- | --- |
| **HTransferPS5** | Importa archivos que ya están en tu ordenador y conserva versiones locales. Puedes organizar, verificar y exportar sin abrir GarlicTransfer. |
| **GarlicTransfer** | Herramienta independiente con la que tú manejas la descarga o el envío y su perfil de transferencia. Conserva también sus metadatos de transferencia si vas a recuperar la partida con esa herramienta. |
| **GarlicSaves** | Servicio distinto. Algunas funciones remotas de GarlicTransfer usan autorización de GarlicSaves y trabajadores de terceros, según la versión y su configuración. Consulta la documentación de GarlicTransfer antes de autorizar un servicio remoto o enviarle datos. |

HTransferPS5 funciona sin cuenta de GarlicSaves ni datos de acceso a PlayStation. Conserva cualquier dato de acceso que utilicen herramientas externas en su aplicación correspondiente y fuera de informes de errores o capturas. [Documentación de GarlicTransfer](https://github.com/earthonion/GarlicTransfer)

## La copia importada no aparece o está incompleta

- Comprueba que elegiste la carpeta de una descarga terminada con archivos `sdimg_*` y que el disco sigue conectado. Para incluir los metadatos de un perfil organizado, selecciona la carpeta que contiene tanto `Saves` como `Transfer-Metadata`. La biblioteca incluye los guardados y los archivos compatibles `metadata.db` y `manifest.json` que encuentra en la estructura de la copia.
- Cuando una versión contenga varios archivos o subcarpetas, conserva su estructura original. Evita combinar archivos de dos partidas o perfiles diferentes.
- Si el fallo ocurre en MCP, comprueba que el cliente apunta a la misma biblioteca que usa la aplicación de escritorio. [Configuración de MCP](MCP.es.md#configuración)

## Falla la verificación SHA-256

Un archivo puede faltar, haber cambiado o resultar ilegible. Mantén la versión original para poder investigar. Si conservas la descarga original, comprueba que esté completa y vuelve a importarla como otra versión. Si la copia completa más reciente falla, prueba con una versión anterior que puedas verificar. Envía únicamente una versión que supere la comprobación y cuyo juego y perfil hayas confirmado.

## La PS5 no acepta la copia

Confirma en GarlicTransfer el juego, su edición y el perfil elegido. La comprobación de la biblioteca confirma la integridad de los archivos archivados. La PS5 y el juego deciden qué partidas son compatibles. Si ya existe una partida en el destino, guarda primero ese progreso por una vía recuperable. Si necesitas una vía oficial de recuperación, comprueba qué datos tienes disponibles tanto en la nube de PlayStation Plus como en la copia USB de la consola. [Nube de PlayStation Plus](https://www.playstation.com/es-es/support/subscriptions/ps5-ps-plus-cloud-storage/) · [Copia y restauración de PS5 por USB](https://www.playstation.com/es-es/support/hardware/back-up-ps5-data-USB/)

## Informar de un problema

Incluye la versión de HTransferPS5, la del sistema operativo, la acción que realizaste, lo que esperabas y un mensaje de error anonimizado. Cuando el problema sea de transferencia, incluye también las versiones de GarlicTransfer y del software de la PS5. Usa archivos de ejemplo y elimina de los informes y capturas cualquier partida real, identificador de cuenta, dirección de red, ruta personal o credencial. Si se trata de un problema de seguridad, usa el [canal de informes privados](../SECURITY.es.md).
