cask "snapchat-memories-viewer" do
  version "1.2"
  sha256 "afc5e8be1cea7b07d6e992a99731621fb6d195a628058058f0c8c32d0c5d6957"

  url "https://github.com/wyattx05/Project-Memories/releases/download/v#{version}/Snapchat.Memories.Viewer.Mac.zip"
  name "Snapchat Memories Viewer"
  desc "Browse your exported Snapchat memories offline"
  homepage "https://github.com/wyattx05/Project-Memories"

  depends_on :macos

  app "Snapchat Memories Viewer.app"

  postflight do
    system_command "/usr/bin/xattr",
                   args: ["-cr", "#{appdir}/Snapchat Memories Viewer.app"]
  end
end
