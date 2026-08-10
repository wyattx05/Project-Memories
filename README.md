# <img src="assets/icons/snapchat-memories-1024x1024.png" alt="Project Memories Icon" width="48" height="48" align="center"> Project-Memories

With Snapchat now making you pay to store your memories, I wanted to create an easy way for anyone to save and view their memories in an interface similar to the Snapchat experience we all love.

This repository includes Python scripts to curate your memories (preserving all metadata and captions) plus an Electron app that provides a Snapchat-like memories interface for browsing your saved memories offline at ease.

## Update June 2026
This app is updated to now support large ammounts of memories. I have tested it with 13k memories.

I have noticed my snapchat memories now actually download when I request my data requirng me to change up my Python scripts. I don't know if this is the case for everyone so I have included older scripts in the Python folder that should help if you only have the JSON file avalible.

## ✨ Features

- 📱 **Snapchat-Like Interface** - Familiar dark & light mode UI
- 🗓️ **Multiple View Modes** - Home, Years, and Places tabs
- 🗺️ **Location Grouping** - Automatic reverse geocoding for place names
- 📅 **Year Organization** - Browse memories by year and month
- 🎬 **Full Media Support** - View images and videos with complete metadata
- ✨ **Flashbacks** - Random memory flashbacks just like Snapchat
- 🔒 **Privacy First** - Everything runs locally, your data never leaves your device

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

## 🚀 Quick Start (For Users)

### Step 1: Install the App

**[Download the latest release for your platform](https://github.com/wyattx05/Project-Memories/releases)**

#### macOS Installation

⚠️ **Important for Mac users:** Since this app is not signed with an Apple Developer certificate, you'll see a security warning. Here's how to open it after installing the application:

**Method 1:**

1. **Right-click** (or Control-click) the app and select **"Open"**
2. Click **"Open"** again in the security dialog
3. The app will now open and be trusted for future use

**Method 2 (Terminal):**
```bash
# Navigate to where you saved the app
cd /Applications

# Remove the quarantine flag
xattr -cr "Snapchat Memories Viewer.app"
```

**Now you can open it normally**


**Why does this happen?** This app is open-source and I do not have an Apple Developer Account. The app is completely safe - you can review the source code yourself! - if you would rather you can clone this repo and build the app yourself.

#### Windows Installation

Download the installer and run it. Windows Defender might show a warning - click "More info" then "Run anyway."

### Step 2: Download Your Snapchat Data

1. Visit [Snapchat's Download My Data](https://accounts.snapchat.com/accounts/downloadmydata)
2. Request your data export
3. Download all the zip files of your memories

At this point you should have all your memories, overlays, and metadata in raw form

5. Combine all your memories into a single folder named **memories_folder** - make sure to include the signle JSON file in that folder

### Step 3: Process Your Memories

Place the scripts in the parent folder where the memories folder is being stored. Then, make sure the memories folder is named memories. It should be by default.
Also make sure to copy the memories_history.json file from the json folder into the memories folder for the last script to run and the memories viewer application to work.

Run the Python scripts in order:

```bash

# 1. Add captions/overlays
python python/apply_overlay_captions.py

# 2. Add location names
python python/add_location_names.py

# 3. Add filenames to JSON
python python/attach_filenames_to_json.py
```
### This should curate your memories to work with the electron app. if your snapchat memories didn't come downloaded in the zip files, refer to my downloader script also in the Python folder.


### Step 4: View Your Memories

1. Open the app and click the 📁 button
2. Select your processed memories_folder
3. Enjoy your memories offline!

## 🛠️ Tech Stack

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


## 💡 Acknowledgments

- Inspired by the Snapchat Memories experience
- Uses OpenStreetMap's Nominatim for location data
- Built with Electron for cross-platform compatibility

---
if you have any questions or concerns please feel free to email me - whanderson024@gmail.com

**Note:** This is an independent project and is not affiliated with Snapchat Inc.
