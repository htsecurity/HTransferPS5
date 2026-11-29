# Servidor MCP de solo lectura

**Español** · [English](MCP.md) · [HTransferPS5](../README.es.md)

El servidor permite a un cliente MCP consultar las versiones que ya has importado en tu biblioteca de HTransferPS5 y comprobar su integridad. El cliente ejecuta un proceso local y se comunica por entrada y salida estándar (`stdio`). [Especificación de transporte MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

## Configuración

1. Descarga el código fuente de HTransferPS5 en una carpeta estable. Instala Node.js 22 o posterior y ejecuta `npm ci` desde la carpeta del proyecto.
2. Añade un servidor local `stdio` en tu cliente MCP. Usa la ruta absoluta a Node.js (`command -v node` en macOS o Linux, `where.exe node` en Windows) y la ruta absoluta a `mcp/server.mjs`. Este ejemplo usa el formato JSON habitual. Adapta la configuración a tu cliente.

   ```json
   {
     "mcpServers": {
       "htransferps5": {
         "command": "/ruta/absoluta/a/node",
         "args": ["/ruta/absoluta/a/HTransferPS5/mcp/server.mjs"],
         "env": { "HTRANSFER_LANGUAGE": "es" }
       }
     }
   }
   ```

3. Reinicia el cliente y llama a `list_backups`. Puedes cerrar la aplicación de escritorio mientras consultas la biblioteca.

En Windows, escapa cada barra inversa en JSON, como en `"C:\\Program Files\\nodejs\\node.exe"`. Si usas una biblioteca en otra ubicación, añade `HTRANSFER_LIBRARY_ROOT` con la ruta absoluta de la biblioteca a `env`. Apunta a la carpeta de la biblioteca que usa la aplicación.

`HTRANSFER_LANGUAGE` cambia el idioma de los títulos, descripciones y mensajes del servidor. Usa `es` para español o `en` para inglés. Al copiar la configuración desde HTransferPS5 se indica el idioma activo.

| Sistema | Biblioteca predeterminada |
| --- | --- |
| macOS | `~/Library/Application Support/HTransferPS5/library` |
| Windows | `%APPDATA%\HTransferPS5\library`, o `~/AppData/Roaming/HTransferPS5/library` si falta `APPDATA`. |
| Linux | `$XDG_DATA_HOME/HTransferPS5/library` si `XDG_DATA_HOME` apunta a una ruta absoluta, o `~/.local/share/HTransferPS5/library`. |

## Herramientas

| Herramienta | Argumentos | Resultado |
| --- | --- | --- |
| `list_backups` | Ninguno | Lista de versiones en `backups`. |
| `get_backup` | `id` | Metadatos de esa versión. |
| `verify_backup` | `id` | Comprueba los archivos con el manifiesto SHA-256 y devuelve el resultado general junto con los recuentos de archivos comprobados, ausentes, modificados e inesperados. |

Usa el UUID devuelto por `list_backups` como `id` en las otras herramientas. Los metadatos incluyen el nombre visible, la fecha de importación, el número de archivos y el tamaño en bytes.

Por ejemplo, puedes pedir «Lista las copias de mi biblioteca» o «Verifica la última versión de este juego». Para solucionar una verificación fallida, abre la copia en la aplicación de escritorio y revisa [qué hacer si falla SHA-256](TROUBLESHOOTING.es.md#falla-la-verificación-sha-256).

## Privacidad

Las respuestas contienen metadatos de la biblioteca o resultados de verificación. El servidor mantiene en tu ordenador el contenido de las partidas y las rutas privadas. La comunicación con el cliente es local. Un cliente conectado a un proveedor remoto podría compartir con ese proveedor los metadatos que recibe, incluidos los nombres con los que guardaste las copias. Usa clientes de confianza y evita incluir identificadores personales en esos nombres.
