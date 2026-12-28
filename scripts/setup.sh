#!/usr/bin/env bash
# One-time setup on Debian or Ubuntu.
set -e
sudo apt-get install -y default-jdk-headless aapt apksigner zipalign dalvik-exchange
curl -L -o /tmp/android-34.jar https://raw.githubusercontent.com/Sable/android-platforms/master/android-34/android.jar
npm install
