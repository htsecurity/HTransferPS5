# HTransferPS5

[Español](README.es.md) · **English**

[![Latest release](https://img.shields.io/github/v/release/htsecurity/HTransferPS5?label=release)](https://github.com/htsecurity/HTransferPS5/releases)
[![Licence: GPL-3.0](https://img.shields.io/github/license/htsecurity/HTransferPS5)](LICENSE)

![HTransferPS5: back up, verify and export your PS5 saves](docs/images/banner.en.png)

HTransferPS5 is a free desktop app that keeps a safe copy of your PS5 saves on your computer. You download your saves with **GarlicTransfer**, a separate app. HTransferPS5 stores them in a local library, keeps several versions, checks with SHA-256 that no file has changed, and exports a copy whenever you need one. It never connects to the PS5 itself. There are builds for macOS, Windows and Linux, in English or Spanish.

[Download](#download) · [Receive saves](#receive-and-back-up-your-saves) · [Send a save back](#send-a-save-back-to-your-ps5) · [Story editor](#story-editor) · [Find saves](#find-saves) · [FAQ](#faq) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [MCP](docs/MCP.md)

> [!TIP]
> **Support the project ⭐** If HTransferPS5 and [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab) get enough support (stars, shares, feedback), I'll record the whole process for real on my own PS5, step by step: backing up the saves, editing one and loading it back. Star the repo and share it if you want that video.
> 
> **Need help?** If something isn't clear, ask in the video comments or [open an issue](https://github.com/htsecurity/HTransferPS5/issues) (never attach your save files): I'll try to help everyone.

## Video tutorials

- ▶ **Short: back up your PS5 saves (GarlicTransfer + HTransferPS5):** [youtube.com/shorts/Uc3q78FvIQc](https://youtube.com/shorts/Uc3q78FvIQc)
- ▶ **Full tutorial (3.5 min): back up, edit a GTA VI save with [GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab) and load it on your PS5:** [watch on YouTube](https://www.youtube.com/watch?v=D-oJakhgjRg)
- En español: [copia de tus partidas](https://youtube.com/shorts/H-ozB-mRduM) · [tutorial completo](https://www.youtube.com/watch?v=0BGYkJ6Bp5w)

All videos: [htsecurity on YouTube](https://www.youtube.com/@htsecuritygithub).

## How it works

![How it works: receive with GarlicTransfer, back up and verify in HTransferPS5, send back with GarlicTransfer](docs/images/how-it-works.en.png)

1. **Receive.** GarlicTransfer downloads your saves from the PS5 to your computer.
2. **Back up and verify.** HTransferPS5 imports that folder into its library and checks every file with SHA-256.
3. **Send back when you need it.** GarlicTransfer uploads the saves to the PS5, and HTransferPS5's Send guide shows the steps.

> [!NOTE]
> GarlicTransfer moves the saves, and HTransferPS5 keeps the verified copies. GarlicTransfer needs you to sign in with a GarlicSaves account. The library itself works offline, with no console and no account.

## Download

Get the file for your computer from [Releases](https://github.com/htsecurity/HTransferPS5/releases) (version 0.3.1).

| Your computer | File | Status |
| --- | --- | --- |
| macOS, Apple Silicon | `HTransferPS5-0.3.1-arm64-mac.zip` | **Supported**: tested by hand |
| macOS, Intel | `HTransferPS5-0.3.1-mac.zip` | Beta |
| Windows | `HTransferPS5.0.3.1.exe` (portable, no installer) | Beta |
| Linux | `HTransferPS5-0.3.1.AppImage` | Beta |

Beta means the app is built and its automated tests run in CI, but nobody has tried that build by hand yet.

**First open**

- **macOS:** unzip the file and move **HTransferPS5** to **Applications**. The app is not notarized, so macOS may block it the first time. Go to **System Settings → Privacy & Security** and click **Open Anyway**. [Safely open apps on your Mac](https://support.apple.com/en-us/102445)
- **Windows:** run the `.exe`. If SmartScreen shows "Windows protected your PC", click **More info → Run anyway**.
- **Linux:** run `chmod +x HTransferPS5-0.3.1.AppImage`, then `./HTransferPS5-0.3.1.AppImage`. If it asks for FUSE, install FUSE 2 (`libfuse2t64` on Ubuntu 24.04 or later, `libfuse2` on 22.04).

The app follows your system language (English or Spanish). Change it with the **Language** selector at the top right. The app remembers your choice.

![HTransferPS5 home screen with a made-up demo backup](docs/screenshots/home.en.png)

The screenshots in this README use made-up demo data.

## Receive and back up your saves

**Before you start:** your computer and PS5 must be on the same local network, and you need GarlicTransfer.

- **macOS:** in HTransferPS5, open **Transfer → Install GarlicTransfer**. It downloads the official GarlicTransfer 0.4.5 DMG, checks its SHA-256, adds the local network usage description and installs it in `~/Applications`. When you open GarlicTransfer and macOS asks whether it may find devices on local networks, choose **Allow**. If GarlicTransfer is already installed, HTransferPS5 checks that installation instead. The **Transfer** page shows what it found, and you can check the permission later in **System Settings → Privacy & Security → Local Network**.
- **Windows and Linux:** install GarlicTransfer from its [official releases](https://github.com/earthonion/GarlicTransfer/releases) and follow its instructions.
- **Python:** On macOS and Linux, GarlicTransfer needs Python 3.10 or later with the `cryptography` package (for example, install Python from python.org, then run `python3 -m pip install cryptography`). The Windows version includes Python.

> [!NOTE]
> The button names below come from GarlicTransfer 0.4.5 with its default look. GarlicTransfer is in English only. Its own docs are the reference for your version.

**In GarlicTransfer**

1. **Sign in once.** Open **Settings**, keep **Use remote oracle (no jailbroken console needed)** ticked, and click **Authorize this installation**. Approve the request in your browser with your GarlicSaves account. No account yet? Create one at [garlicsaves.com/register](https://garlicsaves.com/register).
2. **Pair the PS5.** Click **Locate PS5 → Find PlayStations**, choose your PS5 as **OFW**, then click **Pair this PS5**. On the PS5, go to **Settings → System → System Software → Data Transfer** and select **GarlicTransfer Pairing**. "Can't transfer data" is expected there. Wait until GarlicTransfer says **Paired!**. Version 0.4.5 forgets the pairing when it restarts, so pair again after a restart.
3. **List your saves.** Click **PS5 to PC → Browse Console Saves**. The PS5 stays at its home screen. If the app shows "Console action required", briefly press the PS5 power button until it beeps, then release it.
4. **Download.** Tick the saves you want, click **Download selected** and wait until the status says "Downloaded N selected entries". They go to `Documents/GarlicTransfer`, in one folder per console.
5. **Finish.** Click **Finish and reboot console**, then **Continue**.

**In HTransferPS5**

6. Click **Create backup**. Give it a **Name** and, if you like, an **Optional note** to tell versions apart.
7. Click **Choose folder and save** and pick the downloaded folder that contains the `sdimg_*` files. To keep the transfer metadata too, pick the console profile folder that contains `Saves` and `Transfer-Metadata`. You should see "Backup saved to the library."
8. In **Library**, click **Verify**. "Integrity verified" means every file still matches the list made at import. Keep the original GarlicTransfer folder as well.

| Create a backup from a GarlicTransfer download | Verify it with SHA-256, then export a copy |
| --- | --- |
| ![Create backup dialog with a made-up demo save](docs/screenshots/create-backup.en.png) | ![Library with a verified demo backup](docs/screenshots/library-verified.en.png) |

## Send a save back to your PS5

> [!WARNING]
> Uploading can overwrite or remove saves on the PS5. If you are replacing a save that is already there, GarlicTransfer asks you to delete it on the console first. Before you start, back up your current progress somewhere you can restore it from, such as [PlayStation Plus cloud storage](https://www.playstation.com/en-us/support/subscriptions/ps5-ps-plus-cloud-storage/) or a [USB backup](https://www.playstation.com/en-us/support/hardware/back-up-ps5-data-USB/). Restoring a USB console backup erases the current data on the PS5.

1. **Keep a verified copy.** In HTransferPS5, **Verify** the version you want and **Export** it to a folder outside the library. Keep the file structure, the profile folder with its transfer metadata, and a second copy. GarlicTransfer uploads what is in its own download folder for that console. Your export is a safety copy. Copying a library version back into that folder before uploading hasn't been tested yet.
2. **Replacing a save? Delete it on the PS5 first.** GarlicTransfer says: "If replacing an existing save, delete it on the PS5. New external saves do not need this step."
3. **Prepare the upload.** Make sure GarlicTransfer is signed in and the PS5 is paired (steps 1 and 2 of [Receive](#receive-and-back-up-your-saves); 0.4.5 forgets the pairing after a restart). Then, in GarlicTransfer, click **PC to PS5 → Prepare Upload**. Under **Upload destination**, choose the user, tick the game or its saves, and click **Upload**.
4. **Accept it on the PS5.** Go to **Settings → System → System Software → Data Transfer**, select **GarlicTransfer** and follow the prompts. Don't press the PS5 power button during an upload.
5. **Check it.** When the transfer ends, click **Cancel** in GarlicTransfer to stop waiting. Open the game with the right profile and load the save.

> [!NOTE]
> GarlicTransfer has no "pick an HTransferPS5 backup" button. HTransferPS5's shorter in-app **Send to PS5** guide says to choose the backup and destination account; in GarlicTransfer you choose the destination user and the game, as in step 3. SHA-256 only proves the files are unchanged: whether the game, account and console software accept a save shows when you load it. The steps depend on your GarlicTransfer version and PS5 system software. See also the [official PlayStation transfer guide](https://www.playstation.com/en-us/support/hardware/transfer-games-saved-data-ps4-ps5/).

## Find saves

Open **Find saves**, type the game title and click **Search GitHub**. Open a repository or its **Releases** page to read the description, compatibility notes and downloads. **Search the web** opens the same title search in your browser. Only the title you typed is sent, and downloads happen on the source pages. Check where a save comes from before you use it.

## Story editor

The **Save editor** edits GTA VI story mode saves. It works on a **decrypted copy** of the story file, never on the encrypted `sdimg_*` container, and it always writes a new file. To get the decrypted file out of GarlicTransfer, and to put your edited copy back, see [Put an edited GTA VI save back on your PS5](#put-an-edited-gta-vi-save-back-on-your-ps5). The editor needs Python 3.10 or later.

1. Open **Save editor** and click **Choose file**. It shows the file's type, size and SHA-256.
2. The first time, click **Set up editor**. It downloads the Save Garage 1.36.2 modules and checks their hashes.
3. Click **View save details**.
4. Pick your changes: **Unlock all 61 cheats**, **Max out Jason and Lucía’s attributes**, **Fill armour**, **Health** (for the active character) or each character's profile score (check the rating name in game).
5. Click **Save an edited copy** and give it a new name.

The editing runs on your computer. If the file isn't a decrypted story save, the editor says "Select a decrypted GTA VI save." For the full editor, with money, parts of the 100% checklist, characters and raw stats, use **[GTA VI Save Lab](https://github.com/htsecurity/GTA-VI-Save-Lab)**. Its README covers what each edit does.

> [!WARNING]
> **Every edit here is Experimental.** None has been loaded on a PS5 yet, so keep your backup. The editor marks cheats unlocked in the copy, but we haven't seen them in game yet. The game lists cheats only after the story ending; this editor has no option to show them earlier (GTA VI Save Lab has **Use cheats before finishing the story**). Super Jump can't be unlocked. Using a cheat in game turns off saving and trophies for that session. Story mode only: never use edited saves online.

<details>
<summary>What has been tested in GTA VI Save Lab 1.0.0</summary>

- [GTA VI Save Lab 1.0.0](https://github.com/htsecurity/GTA-VI-Save-Lab/releases/latest) was tested end to end on a copy of a real save on a Mac: open, edit, save the copy, read it back. No Save Lab copy has been loaded on a PS5 yet.
- Money (without the extra stacks) and the completion parts Gyms, Discovery, Activities (meditation) and Fencing are marked **Tested**, based on Save Garage 1.36.2's PS5 notes. Everything else, cheats included, is **Experimental**.
- It completes parts of the 100% checklist, not the whole 100%.
- macOS on Apple Silicon is supported. Windows, Linux and Intel Mac builds are in beta.

</details>

## Put an edited GTA VI save back on your PS5

> [!WARNING]
> Nobody has loaded a copy edited by HTransferPS5 or GTA VI Save Lab on a PS5 yet. The author has done the replace, encrypt and upload steps below with GarlicTransfer 0.4.2, using an unedited save file. Back up your current progress first (see the warning in [Send a save back](#send-a-save-back-to-your-ps5)).

You need the game's saves downloaded with GarlicTransfer and backed up in HTransferPS5 (see [Receive and back up your saves](#receive-and-back-up-your-saves)). Use a manual save slot, not the autosave.

**In GarlicTransfer: get the decrypted story file**

1. **Decrypt the slot.** Open **Local files**, choose the console and user, then the game, then the manual slot's container, named like `sdimg_SAVEDATASARC000N`. Click **Decrypt & edit**. This uploads the save to the GarlicSaves volunteer workers, which decrypt it and send it back.
2. **Export the story file.** In the list of decrypted files, select `SARC000N` (it has no extension), click **More ▾ → Export file** and save it. Leave GarlicTransfer on this screen.

**Edit the copy**

3. Open the exported file in **Save editor** (see [Story editor](#story-editor)) or in GTA VI Save Lab, make your changes and save a new file: **Save an edited copy** in HTransferPS5, **Save edited copy** in Save Lab. A decrypted slot is not always a JSAV story file. If the editor refuses it, stop here.

**In GarlicTransfer: re-encrypt and upload**

4. **Put the edited copy in.** On the decrypted files screen, select `SARC000N` → **More ▾ → Replace file…** and pick your edited copy. The file keeps the name `SARC000N`. Keep **Use current ID** ticked (it is by default), so the save keeps its own account.
5. **Encrypt.** Click **Save & encrypt**, then **Continue** when GarlicTransfer asks to replace the save ("A backup will be created first."). Encrypting also uploads the save to the GarlicSaves workers.
6. **Upload.** The upload puts back only the slots you downloaded, so make sure you downloaded **every** save of the game first (all ticked in Receive step 4) and backed them up. Then delete that game's saves on the PS5 (step 2 of [Send a save back](#send-a-save-back-to-your-ps5)) and follow steps 3 to 5 there, ticking the whole game. The author did it this way: deleted all of the game's saves, then uploaded the game's whole set.
7. **Load it.** In the game, choose **Load Game** and pick the same slot you edited. It keeps its old title.

## FAQ

<details>
<summary><b>Do I need a jailbreak?</b></summary>

No. GarlicTransfer describes itself as "Upload and Download PS5 saves to a latest firmware console. Without a jailbreak." It moves saves through the PS5's own **Data Transfer** menu. The author has used it with one PS5, so we can't promise it works on every console, firmware or region.

</details>

<details>
<summary><b>Is it free?</b></summary>

Yes. HTransferPS5 is free, open-source software under the GPL-3.0. GarlicTransfer is a separate open-source app. It needs a GarlicSaves account, and we haven't checked GarlicSaves' terms or costs, so read them before you sign up.

</details>

<details>
<summary><b>Is it safe for my save?</b></summary>

HTransferPS5 never changes the files you import. It copies them into the library, **Verify** checks them against their SHA-256 list, and **Export** writes a new folder. The story editor always writes a new file. The risky step is the upload to the PS5, because it can replace or remove saves on the console. Back up your current progress first (see the warning in [Send a save back](#send-a-save-back-to-your-ps5)).

</details>

<details>
<summary><b>Does it work on Windows or Linux?</b></summary>

The Windows and Linux builds are made and tested automatically in CI, but nobody has tried them by hand yet, so they are beta. **Install GarlicTransfer** is macOS only. On Windows and Linux, install GarlicTransfer from its [releases](https://github.com/earthonion/GarlicTransfer/releases).

</details>

<details>
<summary><b>What are GarlicTransfer and GarlicSaves?</b></summary>

- **[GarlicTransfer](https://github.com/earthonion/GarlicTransfer)**, by earthonion, is the separate app that downloads saves from the PS5 and uploads them back, through the PS5's own Data Transfer. HTransferPS5 installs version 0.4.5 on macOS; newer versions exist (0.4.15 on 30 Nov 2026). The author has done real downloads, decrypt-replace-encrypt and uploads with GarlicTransfer 0.4.2 on a Mac and a PS5.
- **GarlicSaves** is an online service whose workers are run by volunteers. GarlicTransfer signs in to it with your GarlicSaves account and uses its workers to work out the keys for transfers. **Decrypt** and **Encrypt** in GarlicTransfer upload the save itself to those workers.
- HTransferPS5 is not part of either project. [What each app handles](docs/TROUBLESHOOTING.md#garlictransfer-garlicsaves-and-the-local-library)

</details>

## Privacy

HTransferPS5 keeps backups on your computer and works without telemetry or accounts. You start transfers in GarlicTransfer, which manages its own GarlicSaves options and remote services. The optional read-only MCP server exposes backup metadata and verification results. [Set up MCP](docs/MCP.md) · [What each app handles](docs/TROUBLESHOOTING.md#garlictransfer-garlicsaves-and-the-local-library)

## Command line and development

<details>
<summary>Run from source, test and build</summary>

Install Git and Node.js 22 or later, then run:

```sh
git clone https://github.com/htsecurity/HTransferPS5.git
cd HTransferPS5
npm ci
npm start
```

Run the tests with `npm test`. Build on the target system with `npm run dist:mac`, `npm run dist:win` or `npm run dist:linux`. The output goes to `dist/`. If macOS warns you when you open a downloaded build, check where it came from. [Safely open apps on your Mac](https://support.apple.com/en-us/102445)

The optional MCP server lets an AI client list and verify backups, read-only: [Set up MCP](docs/MCP.md). If GarlicTransfer on macOS lacks the local network usage description, see [Prepare a local copy on macOS](docs/TROUBLESHOOTING.md#missing-local-network-usage-description).

</details>

Maintained by [htsecurity](https://github.com/htsecurity). You'll find my other apps at [htsecurity.github.io](https://htsecurity.github.io/en/).

## Credits and licence

- Transfers are done by **[GarlicTransfer](https://github.com/earthonion/GarlicTransfer)** by earthonion, a separate app. The transfer keys come from workers run by the **GarlicSaves volunteers**.
- The story editor runs the Save Garage editing engine:

  Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

  The story editor is a modified version built on Save Garage, not the official one, and it is not made, checked, supported, or endorsed by NotHGM. It downloads Save Garage 1.36.2's engine modules unchanged and checks their hashes, and it uses the command-line files of [GTA VI Save Lab v0.2.0](vendor/save-lab/UPSTREAM.md). Save Garage builds on gta6-save-editor by CoreyLyu76 (the money editor), and its list of 61 cheats comes from GTA-VI-61-CheatCodes-Unlocker by EizoVoid.
- HTransferPS5 is independent of Sony Interactive Entertainment and GarlicTransfer. It is not affiliated with Sony Interactive Entertainment, Rockstar Games, GarlicTransfer, GarlicSaves or Save Garage. PS5 and GTA VI are named only to say what the app works with.
- Story mode only. Never use edited saves online. Back up your saves first.
- Free software under the [GPL-3.0](LICENSE), with no warranty.
