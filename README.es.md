# HTransferPS5

**Español** · [English](README.md)

[![Última versión](https://img.shields.io/github/v/release/htsecurity/HTransferPS5?label=versi%C3%B3n)](https://github.com/htsecurity/HTransferPS5/releases)
[![Licencia: GPL-3.0](https://img.shields.io/github/license/htsecurity/HTransferPS5?label=licencia)](LICENSE)

![HTransferPS5: guarda, verifica y exporta tus partidas de PS5](docs/images/banner.es.png)

HTransferPS5 es una aplicación de escritorio gratuita que guarda una copia segura de tus partidas de PS5 en tu ordenador. Las partidas se descargan con **GarlicTransfer**, una aplicación aparte. HTransferPS5 las guarda en una biblioteca local, conserva varias versiones, comprueba con SHA-256 que ningún archivo ha cambiado y exporta una copia cuando la necesites. Nunca se conecta a la PS5 por sí misma. Hay versiones para macOS, Windows y Linux, en español o en inglés.

[Descarga](#descarga) · [Recibir partidas](#recibir-y-guardar-tus-partidas) · [Devolver una partida](#devolver-una-partida-a-tu-ps5) · [Editor de historia](#editor-de-historia) · [Buscar guardados](#buscar-guardados) · [Preguntas frecuentes](#preguntas-frecuentes) · [Solución de problemas](docs/TROUBLESHOOTING.es.md) · [MCP](docs/MCP.es.md)

> [!TIP]
> **Apoya el proyecto ⭐** Si HTransferPS5 y [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab) reciben suficiente apoyo (estrellas, compartidos, comentarios), grabaré yo mismo todo el proceso de verdad en mi PS5, paso a paso: copiar las partidas, editar una y volver a cargarla. Dale una estrella al repositorio y compártelo si quieres ese vídeo.
> 
> **¿Necesitas ayuda?** Si algo no queda claro, pregúntalo en los comentarios del vídeo o [abre una incidencia](https://github.com/htsecurity/HTransferPS5/issues) (nunca adjuntes tus partidas): intentaré ayudar a todos.

## Vídeos tutoriales

- ▶ **Short: haz copia de tus partidas de PS5 (GarlicTransfer + HTransferPS5):** [youtube.com/shorts/H-ozB-mRduM](https://youtube.com/shorts/H-ozB-mRduM)
- ▶ **Tutorial completo (3,5 min): copia, edita una partida de GTA VI con [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab) y cárgala en tu PS5:** [verlo en YouTube](https://www.youtube.com/watch?v=0BGYkJ6Bp5w)
- In English: [back up your saves](https://youtube.com/shorts/Uc3q78FvIQc) · [full tutorial](https://www.youtube.com/watch?v=D-oJakhgjRg)

Todos los vídeos: [htsecurity en YouTube](https://www.youtube.com/@htsecuritygithub).

## Cómo funciona

![Cómo funciona: recibe con GarlicTransfer, guarda y verifica en HTransferPS5, devuelve con GarlicTransfer](docs/images/how-it-works.es.png)

1. **Recibir.** GarlicTransfer descarga tus partidas de la PS5 a tu ordenador.
2. **Guardar y verificar.** HTransferPS5 importa esa carpeta a su biblioteca y comprueba cada archivo con SHA-256.
3. **Devolver cuando haga falta.** GarlicTransfer sube las partidas a la PS5, y la guía Enviar de HTransferPS5 te enseña los pasos.

> [!NOTE]
> GarlicTransfer mueve las partidas y HTransferPS5 guarda las copias verificadas. GarlicTransfer necesita que inicies sesión con una cuenta de GarlicSaves. La biblioteca funciona sin conexión, sin consola y sin cuenta.

## Descarga

Descarga el archivo para tu ordenador desde [Releases](https://github.com/htsecurity/HTransferPS5/releases) (versión 0.3.1).

| Tu ordenador | Archivo | Estado |
| --- | --- | --- |
| macOS, Apple Silicon | `HTransferPS5-0.3.1-arm64-mac.zip` | **Compatible**: probado a mano |
| macOS, Intel | `HTransferPS5-0.3.1-mac.zip` | Beta |
| Windows | `HTransferPS5.0.3.1.exe` (portable, sin instalador) | Beta |
| Linux | `HTransferPS5-0.3.1.AppImage` | Beta |

Beta significa que la aplicación se compila y pasa sus pruebas automáticas en CI, pero nadie ha probado esa versión a mano todavía.

**Primera apertura**

- **macOS:** descomprime el archivo y mueve **HTransferPS5** a **Aplicaciones**. La aplicación no está notarizada, así que macOS puede bloquearla la primera vez. Ve a **Ajustes del Sistema → Privacidad y seguridad** y pulsa **Abrir igualmente**. [Abrir apps de forma segura en el Mac](https://support.apple.com/es-es/102445)
- **Windows:** ejecuta el `.exe`. Si SmartScreen muestra «Windows protegió su PC», pulsa **Más información → Ejecutar de todas formas**.
- **Linux:** ejecuta `chmod +x HTransferPS5-0.3.1.AppImage` y después `./HTransferPS5-0.3.1.AppImage`. Si pide FUSE, instala FUSE 2 (`libfuse2t64` en Ubuntu 24.04 o posterior, `libfuse2` en 22.04).

La aplicación sigue el idioma del sistema (español o inglés). Puedes cambiarlo con el selector **Idioma** de arriba a la derecha. La aplicación recuerda tu elección.

![Inicio de HTransferPS5 con una copia de demostración inventada](docs/screenshots/home.es.png)

Las capturas de este README usan datos de demostración inventados.

## Recibir y guardar tus partidas

**Antes de empezar:** el ordenador y la PS5 tienen que estar en la misma red local, y necesitas GarlicTransfer.

- **macOS:** en HTransferPS5, abre **Transferencia → Instalar GarlicTransfer**. Descarga el DMG oficial de GarlicTransfer 0.4.5, comprueba su SHA-256, añade la declaración de uso de red local y lo instala en `~/Applications`. Cuando abras GarlicTransfer y macOS pregunte si puede buscar dispositivos en redes locales, elige **Permitir**. Si ya tienes GarlicTransfer instalado, HTransferPS5 comprueba esa instalación. La página **Transferencia** muestra lo que ha encontrado, y puedes revisar el permiso más tarde en **Ajustes del Sistema → Privacidad y seguridad → Red local**.
- **Windows y Linux:** instala GarlicTransfer desde sus [versiones oficiales](https://github.com/earthonion/GarlicTransfer/releases) y sigue sus instrucciones.
- **Python:** En macOS y Linux, GarlicTransfer necesita Python 3.10 o posterior con el paquete `cryptography` (por ejemplo, instala Python desde python.org y ejecuta `python3 -m pip install cryptography`). La versión de Windows ya incluye Python.

> [!NOTE]
> Los nombres de los botones son los de GarlicTransfer 0.4.5 con su aspecto por defecto. GarlicTransfer solo está en inglés, así que los botones aparecen en inglés. Su documentación es la referencia para tu versión.

**En GarlicTransfer**

1. **Inicia sesión una vez.** Abre **Settings**, deja marcada **Use remote oracle (no jailbroken console needed)** y pulsa **Authorize this installation**. Aprueba la solicitud en el navegador con tu cuenta de GarlicSaves. ¿Aún no tienes cuenta? Créala en [garlicsaves.com/register](https://garlicsaves.com/register).
2. **Empareja la PS5.** Pulsa **Locate PS5 → Find PlayStations**, elige tu PS5 como **OFW** y pulsa **Pair this PS5**. En la PS5, ve a **Ajustes → Sistema → Software del sistema → Transferencia de datos** y elige **GarlicTransfer Pairing**. Es normal que la consola diga que no puede transferir datos. Espera a que GarlicTransfer diga **Paired!**. La versión 0.4.5 olvida el emparejamiento al reiniciarse, así que vuelve a emparejar después de reiniciarla.
3. **Lista tus partidas.** Pulsa **PS5 to PC → Browse Console Saves**. La PS5 se queda en la pantalla de inicio. Si la aplicación muestra «Console action required», pulsa brevemente el botón de encendido de la PS5 hasta que pite y suéltalo.
4. **Descarga.** Marca las partidas que quieras, pulsa **Download selected** y espera a que el estado diga «Downloaded N selected entries». Se guardan en `Documents/GarlicTransfer`, en una carpeta por consola.
5. **Termina.** Pulsa **Finish and reboot console** y después **Continue**.

**En HTransferPS5**

6. Pulsa **Crear copia**. Ponle un **Nombre** y, si quieres, una **Nota opcional** para distinguir versiones.
7. Pulsa **Elegir carpeta y guardar** y elige la carpeta descargada que contiene los archivos `sdimg_*`. Para conservar también los metadatos de transferencia, elige la carpeta del perfil de la consola que contiene `Saves` y `Transfer-Metadata`. Verás «Copia guardada en la biblioteca».
8. En **Biblioteca**, pulsa **Verificar**. «Integridad verificada» significa que cada archivo coincide con la lista creada al importarlo. Conserva también la carpeta original de GarlicTransfer.

| Crea una copia a partir de una descarga de GarlicTransfer | Compruébala con SHA-256 y exporta una copia |
| --- | --- |
| ![Diálogo Crear copia con una partida de demostración inventada](docs/screenshots/create-backup.es.png) | ![Biblioteca con una copia de demostración verificada](docs/screenshots/library-verified.es.png) |

## Devolver una partida a tu PS5

> [!WARNING]
> Subir partidas puede sobrescribir o borrar partidas de la PS5. Si vas a sustituir una partida que ya está en la consola, GarlicTransfer te pide que la borres antes. Antes de empezar, guarda tu progreso actual en un sitio desde el que puedas recuperarlo, como el [almacenamiento en la nube de PlayStation Plus](https://www.playstation.com/es-es/support/subscriptions/ps5-ps-plus-cloud-storage/) o una [copia en USB](https://www.playstation.com/es-es/support/hardware/back-up-ps5-data-USB/). Restaurar una copia de consola en USB borra los datos actuales de la PS5.

1. **Ten una copia verificada.** En HTransferPS5, pulsa **Verificar** en la versión que quieres y después **Exportar** para guardarla en una carpeta fuera de la biblioteca. Conserva la estructura de archivos, la carpeta del perfil con sus metadatos de transferencia y una segunda copia. GarlicTransfer sube lo que hay en su propia carpeta de descargas de esa consola. Tu exportación es una copia de seguridad. Todavía no se ha probado a copiar una versión de la biblioteca en esa carpeta antes de subirla.
2. **¿Vas a sustituir una partida? Bórrala antes en la PS5.** GarlicTransfer dice: «If replacing an existing save, delete it on the PS5. New external saves do not need this step.» (si sustituyes una partida existente, bórrala en la PS5; las partidas externas nuevas no necesitan este paso).
3. **Prepara la subida.** Comprueba que GarlicTransfer tiene la sesión iniciada y la PS5 emparejada (pasos 1 y 2 de [Recibir](#recibir-y-guardar-tus-partidas); la 0.4.5 olvida el emparejamiento al reiniciarse). Después, en GarlicTransfer, pulsa **PC to PS5 → Prepare Upload**. En **Upload destination**, elige el usuario, marca el juego o sus partidas y pulsa **Upload**.
4. **Acéptala en la PS5.** Ve a **Ajustes → Sistema → Software del sistema → Transferencia de datos**, elige **GarlicTransfer** y sigue las instrucciones. No pulses el botón de encendido de la PS5 durante la subida.
5. **Compruébalo.** Cuando termine la transferencia, pulsa **Cancel** en GarlicTransfer para dejar de esperar. Abre el juego con el perfil correcto y carga la partida.

> [!NOTE]
> GarlicTransfer no tiene un botón para «elegir una copia de HTransferPS5». La guía **Enviar a PS5** de la aplicación, más breve, dice que selecciones la copia y la cuenta de destino; en GarlicTransfer eliges el usuario de destino y el juego, como en el paso 3. SHA-256 solo demuestra que los archivos no han cambiado: si el juego, la cuenta y el software de la consola aceptan la partida se ve al cargarla. Los pasos dependen de tu versión de GarlicTransfer y del software del sistema de la PS5. Consulta también la [guía oficial de transferencia de PlayStation](https://www.playstation.com/es-es/support/hardware/transfer-games-saved-data-ps4-ps5/).

## Buscar guardados

Abre **Buscar guardados**, escribe el título del juego y pulsa **Buscar en GitHub**. Abre un repositorio o su página de **Versiones** para leer la descripción, la compatibilidad y las descargas. **Buscar en la web** abre la misma búsqueda por título en tu navegador. Solo se envía el título que escribes, y las descargas se hacen en las páginas de origen. Comprueba de dónde viene una partida antes de usarla.

## Editor de historia

El **Editor de guardados** edita partidas del modo historia de GTA VI. Trabaja con una **copia descifrada** del archivo de historia, nunca con el contenedor cifrado `sdimg_*`, y siempre escribe un archivo nuevo. Para sacar el archivo descifrado de GarlicTransfer y volver a meter tu copia editada, consulta [Devolver una partida de GTA VI editada a tu PS5](#devolver-una-partida-de-gta-vi-editada-a-tu-ps5). El editor necesita Python 3.10 o posterior.

1. Abre **Editor de guardados** y pulsa **Elegir archivo**. Muestra el tipo, el tamaño y el SHA-256 del archivo.
2. La primera vez, pulsa **Preparar editor**. Descarga los módulos de Save Garage 1.36.2 y comprueba sus hashes.
3. Pulsa **Ver datos de la partida**.
4. Elige los cambios: **Desbloquear los 61 trucos**, **Maximizar atributos de Jason y Lucía**, **Llenar el blindaje**, **Salud** (del personaje activo) o el perfil de cada personaje (comprueba el nombre del estado en el juego).
5. Pulsa **Guardar una copia editada** y ponle un nombre nuevo.

La edición se hace en tu ordenador. Si el archivo no es una partida de historia descifrada, el editor muestra «Selecciona un guardado descifrado de GTA VI». Para el editor completo, con dinero, partes de la lista del 100 %, personajes y estadísticas en bruto, usa **[GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab)**. Su README explica qué hace cada cambio.

> [!WARNING]
> **Todos los cambios de este editor son experimentales.** Aún no se ha cargado ninguno en una PS5, así que conserva tu copia de seguridad. El editor marca los trucos como desbloqueados en la copia, pero aún no los hemos visto en el juego. El juego solo muestra los trucos tras el final de la historia; este editor no tiene opción para mostrarlos antes (GTA VI Save Lab tiene **Usar trucos antes de terminar la historia**). Super Jump no se puede desbloquear. Usar un truco en el juego desactiva el guardado y los trofeos durante esa sesión. Solo modo historia: no uses nunca partidas editadas en línea.

<details>
<summary>Qué se ha probado en GTA VI Save Lab 1.0.0</summary>

- [GTA VI Save Lab 1.0.0](https://github.com/htsecurity/GTA-VI-Save-Lab/releases/latest) se probó de principio a fin con una copia de una partida real en un Mac: abrir, editar, guardar la copia y volver a leerla. Todavía no se ha cargado ninguna copia de Save Lab en una PS5.
- El dinero (sin los montones extra) y las partes de progreso Gimnasios, Descubrimientos, Actividades (meditación) y Perista están marcados como **Probado**, según las notas de PS5 de Save Garage 1.36.2. Todo lo demás, trucos incluidos, es **Experimental**.
- Completa partes de la lista del 100 %, no el 100 % entero.
- macOS con Apple Silicon es compatible. Las versiones para Windows, Linux y Mac con Intel están en beta.

</details>

## Devolver una partida de GTA VI editada a tu PS5

> [!WARNING]
> Nadie ha cargado todavía en una PS5 una copia editada con HTransferPS5 o GTA VI Save Lab. El autor ha hecho los pasos de sustituir, cifrar y subir de abajo con GarlicTransfer 0.4.2, usando un archivo de partida sin editar. Guarda antes tu progreso actual (mira el aviso de [Devolver una partida](#devolver-una-partida-a-tu-ps5)).

Necesitas las partidas del juego descargadas con GarlicTransfer y guardadas en HTransferPS5 (mira [Recibir y guardar tus partidas](#recibir-y-guardar-tus-partidas)). Usa una ranura de guardado manual, no el autoguardado.

**En GarlicTransfer: saca el archivo de historia descifrado**

1. **Descifra la ranura.** Abre **Local files**, elige la consola y el usuario, después el juego y después el contenedor de la ranura manual, con un nombre como `sdimg_SAVEDATASARC000N`. Pulsa **Decrypt & edit**. Esto sube la partida a los equipos (workers) voluntarios de GarlicSaves, que la descifran y la devuelven.
2. **Exporta el archivo de historia.** En la lista de archivos descifrados, selecciona `SARC000N` (no tiene extensión), pulsa **More ▾ → Export file** y guárdalo. Deja GarlicTransfer en esa pantalla.

**Edita la copia**

3. Abre el archivo exportado en el **Editor de guardados** (mira [Editor de historia](#editor-de-historia)) o en GTA VI Save Lab, haz los cambios y guarda un archivo nuevo: **Guardar una copia editada** en HTransferPS5, **Guardar copia editada** en Save Lab. Una ranura descifrada no siempre es un archivo de historia JSAV. Si el editor la rechaza, no sigas.

**En GarlicTransfer: vuelve a cifrar y sube**

4. **Mete la copia editada.** En la pantalla de archivos descifrados, selecciona `SARC000N` → **More ▾ → Replace file…** y elige tu copia editada. El archivo conserva el nombre `SARC000N`. Deja marcada la opción **Use current ID** (viene marcada por defecto) para que la partida conserve su propia cuenta.
5. **Cifra.** Pulsa **Save & encrypt** y después **Continue** cuando GarlicTransfer pida sustituir la partida («A backup will be created first.», es decir, antes se crea una copia de seguridad). Al cifrar, la partida también se sube a los equipos de GarlicSaves.
6. **Sube.** La subida solo devuelve las ranuras que descargaste, así que asegúrate de haber descargado **todas** las partidas del juego (todas marcadas en el paso 4 de Recibir) y de tener la copia. Después borra las partidas de ese juego en la PS5 (paso 2 de [Devolver una partida](#devolver-una-partida-a-tu-ps5)) y sigue allí los pasos 3 a 5, marcando el juego entero. El autor lo hizo así: borró todas las partidas del juego y subió el conjunto completo.
7. **Cárgala.** En el juego, elige **Cargar partida** y selecciona la misma ranura que editaste. Conserva su título antiguo.

## Preguntas frecuentes

<details>
<summary><b>¿Necesito jailbreak?</b></summary>

No. GarlicTransfer se describe así: «Upload and Download PS5 saves to a latest firmware console. Without a jailbreak.» (sube y descarga partidas de PS5 en una consola con el último firmware, sin jailbreak). Mueve las partidas con el propio menú **Transferencia de datos** de la PS5. El autor lo ha usado con una PS5, así que no podemos prometer que funcione en todas las consolas, firmwares o regiones.

</details>

<details>
<summary><b>¿Es gratis?</b></summary>

Sí. HTransferPS5 es software libre y gratuito bajo la GPL-3.0. GarlicTransfer es otra aplicación de código abierto. Necesita una cuenta de GarlicSaves, y no hemos revisado las condiciones ni los costes de GarlicSaves, así que léelos antes de registrarte.

</details>

<details>
<summary><b>¿Es seguro para mi partida?</b></summary>

HTransferPS5 nunca cambia los archivos que importas. Los copia a la biblioteca, **Verificar** los compara con su lista SHA-256 y **Exportar** escribe una carpeta nueva. El editor de historia siempre escribe un archivo nuevo. El paso con riesgo es la subida a la PS5, porque puede sustituir o borrar partidas de la consola. Guarda antes tu progreso actual (mira el aviso de [Devolver una partida](#devolver-una-partida-a-tu-ps5)).

</details>

<details>
<summary><b>¿Funciona en Windows o Linux?</b></summary>

Las versiones para Windows y Linux se compilan y se prueban automáticamente en CI, pero nadie las ha probado a mano todavía, así que están en beta. **Instalar GarlicTransfer** solo existe en macOS. En Windows y Linux, instala GarlicTransfer desde sus [versiones](https://github.com/earthonion/GarlicTransfer/releases).

</details>

<details>
<summary><b>¿Qué son GarlicTransfer y GarlicSaves?</b></summary>

- **[GarlicTransfer](https://github.com/earthonion/GarlicTransfer)**, de earthonion, es la aplicación aparte que descarga partidas de la PS5 y las vuelve a subir mediante la Transferencia de datos de la propia PS5. HTransferPS5 instala la versión 0.4.5 en macOS; hay versiones más nuevas (la 0.4.15 el 30 de noviembre de 2026). El autor ha hecho descargas reales, descifrado-sustitución-cifrado y subidas con GarlicTransfer 0.4.2 en un Mac y una PS5.
- **GarlicSaves** es un servicio en línea cuyos equipos (workers) mantienen voluntarios. GarlicTransfer inicia sesión en él con tu cuenta de GarlicSaves y usa sus equipos (workers) para calcular las claves de las transferencias. **Decrypt** y **Encrypt** en GarlicTransfer suben la propia partida a esos equipos.
- HTransferPS5 no forma parte de ninguno de los dos proyectos. [Qué datos maneja cada aplicación](docs/TROUBLESHOOTING.es.md#garlictransfer-garlicsaves-y-la-biblioteca-local)

</details>

## Privacidad

HTransferPS5 guarda las copias en tu ordenador y funciona sin telemetría ni cuentas. Tú inicias las transferencias en GarlicTransfer. Las opciones de GarlicSaves y los servicios remotos que ofrece esa aplicación se gestionan por separado. El servidor MCP es opcional y ofrece consultas de metadatos y verificación de solo lectura. [Configurar el servidor MCP](docs/MCP.es.md) · [Qué datos maneja cada aplicación](docs/TROUBLESHOOTING.es.md#garlictransfer-garlicsaves-y-la-biblioteca-local)

## Línea de comandos y desarrollo

<details>
<summary>Ejecutar desde el código fuente, probar y compilar</summary>

Instala Git y Node.js 22 o posterior y ejecuta:

```sh
git clone https://github.com/htsecurity/HTransferPS5.git
cd HTransferPS5
npm ci
npm start
```

Ejecuta las pruebas con `npm test`. Genera el paquete en el sistema de destino con `npm run dist:mac`, `npm run dist:win` o `npm run dist:linux`. Los resultados quedan en `dist/`. Si macOS muestra un aviso al abrir una compilación descargada, verifica su procedencia. [Abrir apps de forma segura en el Mac](https://support.apple.com/es-es/102445)

El servidor MCP opcional permite que un cliente de IA liste y verifique copias, en solo lectura: [Configurar el servidor MCP](docs/MCP.es.md). Si a GarlicTransfer en macOS le falta la declaración de uso de red local, consulta [Preparar una copia local en macOS](docs/TROUBLESHOOTING.es.md#falta-la-declaración-de-uso-de-red-local).

</details>

Mantenido por [htsecurity](https://github.com/htsecurity). Mis otras aplicaciones están en [htsecurity.github.io](https://htsecurity.github.io/).

## Créditos y licencia

- Las transferencias las hace **[GarlicTransfer](https://github.com/earthonion/GarlicTransfer)**, de earthonion, una aplicación aparte. Las claves de las transferencias salen de los equipos (workers) que mantienen los **voluntarios de GarlicSaves**.
- El editor de historia usa el motor de edición de Save Garage:

  Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

  El editor de historia es una versión modificada basada en Save Garage, no la oficial, y NotHGM no la crea, revisa, mantiene ni respalda. Descarga sin cambios los módulos del motor de Save Garage 1.36.2 y comprueba sus hashes, y usa los archivos de línea de comandos de [GTA VI Save Lab v0.2.0](vendor/save-lab/UPSTREAM.md). Save Garage parte de gta6-save-editor de CoreyLyu76 (el editor de dinero), y su lista de 61 trucos viene de GTA-VI-61-CheatCodes-Unlocker de EizoVoid.
- HTransferPS5 es un proyecto independiente de Sony Interactive Entertainment y de GarlicTransfer. No tiene relación con Sony Interactive Entertainment, Rockstar Games, GarlicTransfer, GarlicSaves ni Save Garage. PS5 y GTA VI se nombran solo para decir con qué funciona la aplicación.
- Solo modo historia. No uses nunca partidas editadas en línea. Haz antes una copia de seguridad de tus partidas.
- Software libre bajo la [GPL-3.0](LICENSE), sin garantía.
