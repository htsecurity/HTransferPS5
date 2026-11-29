# Troubleshooting

[Español](TROUBLESHOOTING.es.md) · **English** · [HTransferPS5](../README.md)

## PS5 does not appear in GarlicTransfer

1. Make sure your computer and PS5 are on and connected to the same local network. A guest network may isolate devices from one another.
2. On versions of macOS with local network controls, open **System Settings → Privacy & Security → Local Network** and check that GarlicTransfer has permission. If you just changed the setting, quit and reopen GarlicTransfer. [Control local network access on macOS](https://support.apple.com/en-gb/guide/mac-help/mchla4f49138/mac)
3. Check that you downloaded the app from the official GarlicTransfer release page and chose the build for your system. If the error occurs only during discovery or transfer, check the release notes for your operating system and PS5 system software. [GarlicTransfer releases](https://github.com/earthonion/GarlicTransfer/releases)

On macOS, HTransferPS5 looks for GarlicTransfer in `/Applications` and `~/Applications`, displays the version it finds, and checks whether the bundle includes a local network usage description. You can open the detected bundle from HTransferPS5 even if the description is missing. Check the actual permission in System Settings.

## Missing local network usage description

Try the official installer for GarlicTransfer 0.4.5 or later first. To add the usage description using the official version 0.4.5 universal DMG, run the script from the project folder and pass the path to the downloaded file. [Official v0.4.5 downloads](https://github.com/earthonion/GarlicTransfer/releases/expanded_assets/v0.4.5)

```sh
scripts/prepare-garlictransfer-macos.sh "/path/to/GarlicTransfer-0.4.5-universal.dmg"
```

The script checks the DMG against its published SHA-256 and prepares `GarlicTransfer.app` in a new `GarlicTransfer-prepared.*` directory. If it adds the local network usage description, it updates the copy's ad hoc signature and checks the resulting signature. It works on a copy, preserves any applicable quarantine, and prints the path to the prepared bundle. If macOS allows you to open the copy, you can install it from Finder. Keep the original installer and any previous installation together with its backups. [Safely open apps on your Mac](https://support.apple.com/en-us/102445)

## GarlicTransfer, GarlicSaves, and the local library

| Component | Role |
| --- | --- |
| **HTransferPS5** | Imports files already on your computer and keeps local versions. You can organize, verify, and export them without opening GarlicTransfer. |
| **GarlicTransfer** | A separate app where you manage downloads, uploads, and their transfer profiles. Keep its transfer metadata if you plan to restore the save using GarlicTransfer. |
| **GarlicSaves** | A separate service. Some remote features in GarlicTransfer use GarlicSaves authorization and third-party workers, depending on the version and configuration. Read the GarlicTransfer documentation before authorizing a remote service or sending data to it. |

HTransferPS5 works without a GarlicSaves account or PlayStation credentials. Keep the credentials used by external tools in their respective apps and out of bug reports and screenshots. [GarlicTransfer documentation](https://github.com/earthonion/GarlicTransfer)

## Imported backup is missing or incomplete

- Check that you selected the folder of a completed download containing `sdimg_*` files and that the drive is still connected. To include metadata from an organized profile, select the folder containing both `Saves` and `Transfer-Metadata`. The library imports the save files and any supported `metadata.db` and `manifest.json` files it finds in the backup structure.
- If a version contains multiple files or subfolders, keep the original structure. Avoid mixing files from different saves or profiles.
- If the problem occurs in MCP, make sure the client points to the same library used by the desktop app. [MCP setup](MCP.md#setup)

## SHA-256 verification fails

A file may be missing, modified, or unreadable. Keep the original version so you can investigate. If you still have the original download, check that it is complete and import it again as a new version. If the latest complete backup fails, try an older version you can verify. Transfer only a version that passes verification and whose game and profile you have confirmed.

## PS5 does not accept the backup

Check the game, edition, and selected profile in GarlicTransfer. Library verification confirms the integrity of the archived files. The PS5 and the game determine which saves they accept. If a save already exists on the destination console, back up that progress in a way you can restore first. For official recovery options, check which data is available in PlayStation Plus cloud storage or a USB console backup. [PlayStation Plus cloud storage](https://www.playstation.com/en-us/support/subscriptions/ps5-ps-plus-cloud-storage/) · [Back up and restore PS5 data using USB](https://www.playstation.com/en-us/support/hardware/back-up-ps5-data-USB/)

## Report a problem

Include your HTransferPS5 version, operating system version, the action you took, what you expected, and an anonymized error message. For transfer issues, also include the GarlicTransfer and PS5 system software versions. Use sample files and remove real saves, account identifiers, network addresses, personal paths, and credentials from reports and screenshots. For security issues, use the private reporting channel. [Security reporting policy](../SECURITY.md)
