# HTransferPS5

**Español** · [English](README.md)

![HTransferPS5](assets/cover.webp)

Aplicación independiente para macOS, Windows y Linux que organiza tus propias partidas guardadas de PS5 en una biblioteca local. Importa archivos de guardado y sus metadatos compatibles, conserva versiones, comprueba su integridad mediante SHA-256 y exporta una copia de trabajo. Al abrir la aplicación por primera vez, la interfaz se muestra en español o inglés según el idioma del sistema. Puedes cambiarla con el selector de idioma y la aplicación recuerda tu elección.

[Inicio rápido](#inicio-rápido) · [Editor](#editor-de-modo-historia) · [Buscar guardados](#buscar-guardados-públicos) · [MCP](docs/MCP.es.md) · [Solución de problemas](docs/TROUBLESHOOTING.es.md)

![Inicio de HTransferPS5 con una copia de demostración](docs/screenshots/desktop.webp)

| Crea una copia a partir de una descarga de GarlicTransfer | Compruébala con SHA-256 y exporta una copia |
| --- | --- |
| ![Diálogo Crear copia con una partida de demostración inventada](docs/screenshots/create-backup.es.png) | ![Biblioteca con una copia de demostración verificada](docs/screenshots/library-verified.es.png) |

## Inicio rápido

Puedes descargar los paquetes para macOS, Windows y Linux desde [Releases](https://github.com/htsecurity/HTransferPS5/releases). Para ejecutar desde código fuente o usar el MCP, sigue estos pasos.

1. Descarga el código fuente de este repositorio. Con Git y Node.js 22 o posterior instalados, puedes obtenerlo y ejecutar la aplicación desde una terminal:

   ```sh
   git clone https://github.com/htsecurity/HTransferPS5.git
   cd HTransferPS5
   npm ci
   npm start
   ```

2. Abre la biblioteca e importa una carpeta local con una copia terminada que contenga archivos `sdimg_*`. Asigna un nombre a la copia y, si te resulta útil, añade una nota para distinguir la versión. Conserva la carpeta de origen.
3. Selecciona la versión y usa la opción de verificar. Si la verificación es correcta, puedes exportar la versión a una carpeta distinta y conservar la biblioteca como referencia.

La biblioteca funciona sin consola ni conexión a Internet. En macOS, abre **Transferencia → Instalar GarlicTransfer**. HTransferPS5 descarga y verifica el DMG oficial de la versión 0.4.5, prepara la declaración de uso de red local del paquete e instala la aplicación en `~/Applications`. Al abrir GarlicTransfer, concede el acceso a la red local si macOS lo solicita. Las autorizaciones de GarlicSaves se gestionan en GarlicTransfer cuando una función las pide.

Si ya tienes GarlicTransfer instalado, HTransferPS5 comprueba la instalación existente. En Windows y Linux, instala y abre GarlicTransfer según las instrucciones de su publicación oficial. [Versiones de GarlicTransfer](https://github.com/earthonion/GarlicTransfer/releases) · [Preparar una copia local en macOS](docs/TROUBLESHOOTING.es.md#falta-la-declaración-de-uso-de-red-local)

## Recibir copias de tu PS5

1. En HTransferPS5, abre la guía de recepción. En macOS, revisa el estado del paquete en HTransferPS5 y confirma el permiso de red local de GarlicTransfer en Ajustes del Sistema.
2. Conecta tu ordenador y tu PS5 a la misma red local. Abre GarlicTransfer y sigue las instrucciones de su versión para descargar tus partidas. Espera a que termine la descarga antes de importar.
3. Localiza la carpeta de la partida en GarlicTransfer e impórtala en HTransferPS5. Si quieres incluir los metadatos del perfil organizado, selecciona la carpeta del perfil que contiene `Saves` y `Transfer-Metadata`. Verifica la nueva versión y conserva el perfil original de GarlicTransfer.

## Preparar un envío a tu PS5

1. Identifica el juego, el perfil y la versión que quieres recuperar. Si el juego ya tiene una partida en la consola, guarda también el progreso actual por una vía que puedas restaurar.
2. Verifica la versión que vas a recuperar y expórtala a una carpeta distinta. Conserva la estructura de archivos y mantén una segunda copia antes de iniciar el envío.
3. Sigue la guía de envío de HTransferPS5 y las instrucciones de tu versión de GarlicTransfer para seleccionar la copia y el perfil de destino. Si te pide eliminar o sustituir una partida existente, detente hasta confirmar que puedes recuperar el progreso actual.
4. Espera a que termine la transferencia y abre el juego con el perfil previsto para confirmar que carga la partida esperada.

La verificación SHA-256 comprueba que los archivos de una versión coinciden con el manifiesto creado al importarla. La compatibilidad del juego, la cuenta y el software de la consola se confirma durante la restauración. Los pasos de transferencia dependen de GarlicTransfer y de la versión de tu PS5. [Transferencia oficial entre consolas PlayStation](https://www.playstation.com/es-es/support/hardware/transfer-games-saved-data-ps4-ps5/)

Para recuperar una partida mediante las opciones de PlayStation, consulta el almacenamiento en la nube de PlayStation Plus o la copia de seguridad de consola en USB. La restauración de una copia de consola en USB borra los datos actuales de la PS5. [Nube de PlayStation Plus](https://www.playstation.com/es-es/support/subscriptions/ps5-ps-plus-cloud-storage/) · [Copia y restauración de PS5 por USB](https://www.playstation.com/es-es/support/hardware/back-up-ps5-data-USB/)

## Editor de modo historia

1. Abre **Editor de guardados → Elegir archivo**. Verás el tipo, tamaño y SHA-256. Los documentos JSON muestran una vista previa de hasta 8 KiB. Los ZIP y otros binarios muestran los primeros 64 bytes en hexadecimal.
2. Para editar GTA VI, usa una copia descifrada del modo historia en formato JSAV. Instala Python 3.10 o posterior si la aplicación lo solicita. Pulsa **Preparar editor** la primera vez para descargar los módulos de Save Garage y comprobar sus hashes.
3. Pulsa **Ver datos de la partida** para revisar los trucos desbloqueados, los atributos y el perfil de cada personaje. Marca **Desbloquear los 61 trucos**, **Maximizar atributos de Jason y Lucía** o **Llenar el blindaje**. Puedes ajustar la salud y los perfiles numéricos de ambos personajes. Comprueba el nombre del estado de cada personaje después de cargarlo en el juego.
4. Pulsa **Guardar una copia editada** y elige un nombre nuevo. Conserva el original y utiliza el flujo de importación de guardados de tu cuenta para enviar la copia editada de vuelta a la consola.

La edición se realiza localmente. Consulta el flujo de descifrado e importación, los ajustes individuales y los ejemplos de perfiles en la guía del editor independiente. [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab)

## Buscar guardados públicos

Abre **Buscar guardados**, escribe el título del juego y pulsa **Buscar en GitHub**. Abre el repositorio o su página de versiones para revisar la descripción, la compatibilidad y las descargas publicadas. **Buscar en la web** abre una consulta por título en tu navegador. Las consultas solo envían el título escrito. Las descargas se gestionan desde las páginas de origen.

## Privacidad

HTransferPS5 guarda las copias en tu ordenador y funciona sin telemetría ni cuentas. Tú inicias las transferencias en GarlicTransfer. Las opciones de GarlicSaves y los servicios remotos que ofrece esa aplicación se gestionan por separado. El servidor MCP es opcional y ofrece consultas de metadatos y verificación de solo lectura. [Configurar el servidor MCP](docs/MCP.es.md) · [Qué datos maneja cada aplicación](docs/TROUBLESHOOTING.es.md#garlictransfer-garlicsaves-y-la-biblioteca-local)

## Quick start

[Quick start in English](README.md#quick-start)

## Desarrollo

```sh
npm ci
npm test
```

Genera el paquete en el sistema de destino con `npm run dist:mac`, `npm run dist:win` o `npm run dist:linux`. Los resultados quedan en `dist/`. Si macOS muestra un aviso al abrir una compilación descargada, verifica su procedencia y consulta a Apple. [Abrir apps de forma segura en el Mac](https://support.apple.com/es-es/102445)

## Licencia

[GPL-3.0](LICENSE). HTransferPS5 es un proyecto independiente de Sony Interactive Entertainment y de GarlicTransfer. Las transferencias se realizan con la aplicación independiente [GarlicTransfer](https://github.com/earthonion/GarlicTransfer).
