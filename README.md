<div align="center">
  <img src="assets/icons/snapchat-memories-iOS-Default-1024@1x.png" alt="Snapchat Memories Viewer Logo" width="80" height="80">
  <h1>Snapchat Memories Viewer</h1>
  <p>A place to store and view your snapchat memories on-device in an app like experience.</p>
</div>

- Python scripts to curate your memories (preserving all metadata and captions)
- Electron app that provides a Snapchat-like memories interface for browsing your saved memories offline at ease.


## App Features

- 📱 **Snapchat-Like Interface** - Familiar user interface
- 🗓️ **Multiple View Modes** - Home, Years, and Places tabs
- 🗺️ **Location Grouping** - Automatic reverse geocoding for place names
- 📅 **Year Organization** - Browse memories by year and month
- 🎬 **Full Media Support** - View images and videos with complete metadata
- 📲 **Phone Companion** - Browse memories in a mobile web view over your local Wi-Fi
- ✨ **Flashbacks** - Random memory flashbacks
- 🔒 **Privacy First** - No internet required to view memories, all local

## Screenshots

<table>
  <tr>
    <td><img src="assets/screenshots/Home.png" alt="Home" width="350" style="height: auto;"></td>
    <td><img src="assets/screenshots/Media Viewer.png" alt="Media Viewer" width="350" style="height: auto;"></td>
    <td><img src="assets/screenshots/Places.png" alt="Places" width="350" style="height: auto;"></td>
    <td><img src="assets/screenshots/Years.png" alt="Years" width="350" style="height: auto;"></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">Media Viewer</td>
    <td align="center">Places</td>
    <td align="center">Years</td>
  </tr>
</table>

## Install App

### Homebrew (Mac)

```bash
brew tap wyattx05/memories https://github.com/wyattx05/Project-Memories
brew install --cask wyattx05/memories/snapchat-memories-viewer
```

[Release 1.3](https://github.com/wyattx05/Project-Memories/releases/latest)

## Download Your Snapchat Data

1. Visit [Snapchat's Download My Data](https://accounts.snapchat.com/accounts/downloadmydata)
2. Request your data export
3. Download all the zip files of your memories

At this point you should have all your memories, overlays, and metadata in raw form

5. Combine all your memories into a single folder named **memories** (if memories not already in a single folder)
6. Move the **memories_history.json** file in the **memories** folder

## Process Your Memories

Place the scripts in the parent folder where the memories folder is being stored.

Run the Python scripts in order:

```bash

# 1. Add captions/overlays
python python/apply_overlay_captions.py

# 2. Add location names
python python/add_location_names.py

# 3. Add filenames to JSON
python python/attach_filenames_to_json.py
```

## View Your Memories

1. Open the app and click the 📁 button
2. Select your processed memories_folder
3. Enjoy your memories offline!

### View Memories on Your Phone

1. Keep the desktop app open and select your processed Memories folder.
2. Click the phone icon and choose **Start sharing**.
3. Connect your phone to the same Wi-Fi network and scan the QR code.
4. Choose **Stop sharing** in the desktop app when you are done.

The phone companion streams the selected photos and videos from the computer. The computer must stay on and connected while you browse. Sharing uses your local network and a temporary link; anyone who can access that link while sharing is active can view the library. It does not upload memories to a cloud service.

## Tech Stack

**Desktop App:**
- [Electron](https://www.electronjs.org/) - Cross-platform desktop framework
- JavaScript (ES6+) - Application logic
- HTML5/CSS3 - User interface
- Node.js - Backend file operations

**Python Scripts:**
- Python 3.x
- `requests` - API calls for reverse geocoding
- `Pillow` - Image processing for captions

**APIs:**
- [Nominatim](https://nominatim.org/) - OpenStreetMap reverse geocoding


## Acknowledgments

- Inspired by the Snapchat Memories experience
- Uses OpenStreetMap's Nominatim for location data
- Built with Electron for cross-platform compatibility

---

**Note:** This is an independent project and is not affiliated with Snapchat Inc.
