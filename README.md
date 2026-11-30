# HTransferPS5

[Español](README.es.md) · **English**

![HTransferPS5](assets/cover.webp)

HTransferPS5 is an independent desktop app for macOS, Windows, and Linux that organizes your own PS5 saves in a local library. It imports save files and supported metadata, keeps multiple versions, verifies their integrity with SHA-256, and exports working copies. The app picks English or Spanish based on your system language on first launch. Use the language selector to change it. The app remembers your choice.

[Quick start](#quick-start) · [Save editor](#story-mode-editor) · [Find saves](#find-public-saves) · [MCP](docs/MCP.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

![HTransferPS5 home screen with a sample backup](docs/screenshots/desktop.en.webp)

| Create a backup from a GarlicTransfer download | Verify it with SHA-256, then export a copy |
| --- | --- |
| ![Create backup dialog with a made-up demo save](docs/screenshots/create-backup.en.png) | ![Library with a verified demo backup](docs/screenshots/library-verified.en.png) |

## Quick start

Download the packages for macOS, Windows, and Linux from [Releases](https://github.com/htsecurity/HTransferPS5/releases). Follow these steps to run the app from source or set up MCP.

1. Install Git and Node.js 22 or later. Clone this repository and start the app from a terminal.

   ```sh
   git clone https://github.com/htsecurity/HTransferPS5.git
   cd HTransferPS5
   npm ci
   npm start
   ```

2. Open the library and import a folder from a completed download that contains `sdimg_*` files. Give the backup a name and add an optional note to identify the version. Keep the source folder.
3. Select the version and verify it. If verification succeeds, you can export it to a separate folder and keep the archived version in the library.

The library works without a console or an internet connection. On macOS, choose **Transfer → Install GarlicTransfer**. HTransferPS5 downloads and verifies the official 0.4.5 DMG, prepares the app's local network usage description, and installs it in `~/Applications`. Open GarlicTransfer and allow local network access if macOS asks. For features that require GarlicSaves authorization, complete the sign-in within GarlicTransfer.

HTransferPS5 checks any existing GarlicTransfer installation. On Windows and Linux, follow the official GarlicTransfer release instructions to set it up and open it. [GarlicTransfer releases](https://github.com/earthonion/GarlicTransfer/releases) · [Prepare a local copy on macOS](docs/TROUBLESHOOTING.md#missing-local-network-usage-description)

## Receive saves from your PS5

1. Open the receive guide in HTransferPS5. On macOS, review the bundle status in HTransferPS5 and check GarlicTransfer's local network permission in System Settings.
2. Connect your computer and PS5 to the same local network. Open GarlicTransfer and follow the instructions for your version to download your saves. Wait for the download to finish before importing it.
3. Find the save folder in GarlicTransfer and import it into HTransferPS5. To include metadata from an organized profile, select the profile folder containing `Saves` and `Transfer-Metadata`. Verify the new version and keep the original GarlicTransfer profile.

## Prepare a transfer to your PS5

1. Identify the game, profile, and version you want to restore. If the game already has a save on the console, back up the current progress in a way you can restore.
2. Verify the version you want to restore and export it to a separate folder. Preserve the file structure and keep a second copy before starting the transfer.
3. Follow the send guide in HTransferPS5 and the instructions for your version of GarlicTransfer to select the backup and destination profile. If GarlicTransfer asks you to delete or replace an existing save, stop until you confirm you can recover your current progress.
4. Wait for the transfer to finish. Open the game using the intended profile and confirm that it loads the expected save.

SHA-256 verification checks that the files in a version match the manifest created during import. The restore confirms whether the game, account, and console software accept the save. Transfer steps depend on your version of GarlicTransfer and your PS5 system software. [Official PlayStation console-to-console transfer guide](https://www.playstation.com/en-us/support/hardware/transfer-games-saved-data-ps4-ps5/)

To restore a save through PlayStation, see PlayStation Plus cloud storage or USB console backups. Restoring a USB console backup erases the current data on the PS5. [PlayStation Plus cloud storage](https://www.playstation.com/en-us/support/subscriptions/ps5-ps-plus-cloud-storage/) · [Back up and restore PS5 data using USB](https://www.playstation.com/en-us/support/hardware/back-up-ps5-data-USB/)

## Story mode editor

1. Choose **Save editor → Choose file** to see its type, size, and SHA-256. JSON documents show a preview of up to 8 KiB. ZIPs and other binary files show the first 64 bytes as hex.
2. To edit GTA VI, use a decrypted JSAV copy from story mode. Install Python 3.10 or later if prompted. The first time, click **Set up editor** to download the Save Garage modules and verify their hashes.
3. Click **View save details** to review unlocked cheats, character attributes, and profiles. Select **Unlock all 61 cheats**, **Max out Jason and Lucía’s attributes**, or **Fill armour**. You can also set health and the numeric profile scores for both characters. Check the rating each character receives after loading the copy in the game.
4. Click **Save an edited copy** and choose a new filename. Keep the original and use your account's save-import workflow to send the copy back to the console.

Edits run locally. For decryption and import steps, individual cheat options, and profile score examples, see the standalone editor guide. [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab)

## Find public saves

Open **Find saves**, enter the game title, and click **Search GitHub**. Open a repository or its releases page to review the description, compatibility information, and published downloads. **Search the web** opens a title search in your browser. Searches send the title you typed. Downloads are managed on the source pages.

## Privacy

HTransferPS5 keeps backups on your computer and works without telemetry or accounts. You start transfers in GarlicTransfer, which manages its own GarlicSaves options and remote services. The optional read-only MCP server exposes backup metadata and verification results. [Set up MCP](docs/MCP.md) · [What each app handles](docs/TROUBLESHOOTING.md#garlictransfer-garlicsaves-and-the-local-library)

## Development

```sh
npm ci
npm test
```

Build on the target operating system using `npm run dist:mac`, `npm run dist:win`, or `npm run dist:linux`. Build output goes into `dist/`. If macOS shows a warning when you open a downloaded build, verify where it came from and consult Apple. [Safely open apps on your Mac](https://support.apple.com/en-us/102445)

## License

HTransferPS5 is independent of Sony Interactive Entertainment and GarlicTransfer. Transfers are handled by the separate GarlicTransfer app. [GPL-3.0](LICENSE) · [GarlicTransfer](https://github.com/earthonion/GarlicTransfer)
