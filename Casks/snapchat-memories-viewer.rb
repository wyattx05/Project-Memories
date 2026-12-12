cask "snapchat-memories-viewer" do
  version "1.3"
  sha256 "c9b93a0dd9b94414c4051b607a5d4b68a1a344ef7f42331d163dfe92d39d625c"

  url "https://github.com/wyattx05/Project-Memories/releases/download/v#{version}/Snapchat.Memories.Viewer.app.zip"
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
