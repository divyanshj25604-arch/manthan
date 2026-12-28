#!/usr/bin/env bash
# Builds a signed APK without Gradle. Needs: aapt, zipalign, apksigner, dalvik-exchange, a JDK and android.jar (API 34).
set -euo pipefail
cd "$(dirname "$0")/.."
JAR="${ANDROID_JAR:-/tmp/android-34.jar}"; M=android/app/src/main; B=build; KEY="${KEYSTORE:-$HOME/.manthan/release.jks}"; PASS="${KEYSTORE_PASS:-manthan-local}"
rm -rf $B/apk && mkdir -p $B/apk/{gen,classes}
node scripts/web.mjs
aapt package -f -m -J $B/apk/gen -M $M/AndroidManifest.xml -S $M/res -I "$JAR"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d $B/apk/classes $(find $M/java $B/apk/gen -name '*.java')  2> $B/apk/javac.log || { cat $B/apk/javac.log; exit 1; }
dalvik-exchange --dex --min-sdk-version=26 --output=$B/apk/classes.dex $B/apk/classes
aapt package -f -M $M/AndroidManifest.xml -S $M/res -A $M/assets -I "$JAR" -0 woff2 -0 arsc -F $B/apk/raw.apk
(cd $B/apk && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 $B/apk/raw.apk $B/apk/aligned.apk
if [ ! -f "$KEY" ]; then mkdir -p "$(dirname "$KEY")"; keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -alias manthan -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Manthan" 2>/dev/null; fi
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --out $B/manthan.apk $B/apk/aligned.apk
apksigner verify --verbose $B/manthan.apk | grep -E "Verifies|v[123] scheme"
ls -lh $B/manthan.apk
