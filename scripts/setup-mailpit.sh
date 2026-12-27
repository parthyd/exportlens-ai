#!/bin/sh
set -eu
if [ "$(uname -s)-$(uname -m)" != "Darwin-arm64" ]; then
 echo "Install Mailpit for your platform and place mailpit on PATH."
 exit 1
fi
mkdir -p .tools
curl -fsSL https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-darwin-arm64.tar.gz -o .tools/mailpit.tgz
echo 'b4a10f859ceaef30f19aa320571a4ea0c885d127e67dcede2bb4da66dd15443a  .tools/mailpit.tgz' | shasum -a 256 -c -
tar -xzf .tools/mailpit.tgz -C .tools mailpit
.tools/mailpit version
