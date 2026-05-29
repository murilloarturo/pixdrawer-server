# Homebrew Distribution Notes

Target user install:

```sh
brew tap murilloarturo/pixdrawer
brew install pixdrawer-server
pixdrawer-server --host 0.0.0.0 --token <long-token>
```

Recommended repository split:

```text
pixdrawer-server        public CLI/API source and GitHub Releases
homebrew-pixdrawer      public Homebrew formula tap
pixdrawer-ios           private iOS app repo
```

## Release Shape

The first release can package the Node CLI as an npm-style tarball and install Node as a Homebrew dependency. Later, if we want a single native binary, we can move the server implementation to Swift or Go.

Formula sketch:

```ruby
class PixdrawerServer < Formula
  desc "Local-first companion server for Pixdrawer"
  homepage "https://github.com/murilloarturo/pixdrawer-server"
  url "https://github.com/murilloarturo/pixdrawer-server/archive/refs/tags/v0.1.0.tar.gz"
  sha256 "<sha256>"
  license "MIT"

  depends_on "node"

  def install
    system "npm", "install", *std_npm_args
  end

  service do
    run [opt_bin/"pixdrawer-server", "--host", "127.0.0.1"]
    keep_alive true
    log_path var/"log/pixdrawer-server.log"
    error_log_path var/"log/pixdrawer-server.error.log"
  end
end
```

For real service use, tokens should come from an environment file or generated setup command, not from a committed formula.
