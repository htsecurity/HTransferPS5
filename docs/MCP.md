# Read-only MCP server

[Español](MCP.es.md) · **English** · [HTransferPS5](../README.md)

The server lets an MCP client look up versions already imported into your HTransferPS5 library and verify their integrity. The client runs a local process and communicates over standard input and output (`stdio`). [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

## Setup

1. Download the HTransferPS5 source code to a folder you plan to keep. Install Node.js 22 or later and run `npm ci` from the project directory.
2. Add a local `stdio` server in your MCP client. Use the absolute path to Node.js (`command -v node` on macOS or Linux, `where.exe node` on Windows) and the absolute path to `mcp/server.mjs`. This example uses the common JSON format. Adapt it to your client.

   ```json
   {
     "mcpServers": {
       "htransferps5": {
         "command": "/absolute/path/to/node",
         "args": ["/absolute/path/to/HTransferPS5/mcp/server.mjs"],
         "env": { "HTRANSFER_LANGUAGE": "en" }
       }
     }
   }
   ```

3. Restart the client and call `list_backups`. The desktop app can stay closed while you query the library.

In Windows JSON paths, escape each backslash, as in `"C:\\Program Files\\nodejs\\node.exe"`. If your library lives elsewhere, add `HTRANSFER_LIBRARY_ROOT` with the absolute library path to `env`. Point it to the library folder used by the desktop app.

`HTRANSFER_LANGUAGE` sets the language of the server’s titles, descriptions, and messages. Use `en` for English or `es` for Spanish. The configuration copied from HTransferPS5 includes the active language.

| Operating system | Default library |
| --- | --- |
| macOS | `~/Library/Application Support/HTransferPS5/library` |
| Windows | `%APPDATA%\HTransferPS5\library`, or `~/AppData/Roaming/HTransferPS5/library` when `APPDATA` is unset. |
| Linux | `$XDG_DATA_HOME/HTransferPS5/library` if `XDG_DATA_HOME` is an absolute path, or `~/.local/share/HTransferPS5/library`. |

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `list_backups` | None | A list of versions in `backups`. |
| `get_backup` | `id` | Metadata for that version. |
| `verify_backup` | `id` | Checks the files against the SHA-256 manifest and returns the overall result and counts of checked, missing, modified, and unexpected files. |

Use the UUID returned by `list_backups` as the `id` for the other tools. Metadata includes the display name, import date, file count, and size in bytes.

For example, ask “List the backups in my library” or “Verify the latest version for this game.” If verification fails, open the backup in the desktop app. [Troubleshoot SHA-256 verification](TROUBLESHOOTING.md#sha-256-verification-fails)

## Privacy

Responses contain library metadata or verification results. The server keeps save contents and private paths on your computer. Communication with the client stays local. A client connected to a remote provider may share received metadata, including the names you gave your backups. Use clients you trust and keep personal identifiers out of backup names.
