#!/bin/sh
set -eu

CDPATH= cd -P "$(dirname "$0")"

supports_java_21() {
    [ -x "$1" ] || return 1
    version=$("$1" -version 2>&1) || return 1
    major=$(printf '%s\n' "$version" | awk -F '"' '/^(openjdk|java) version "/ { split($2, number, /[.+-]/); print number[1]; exit }')
    [ -n "$major" ] && [ "$major" -ge 21 ] 2>/dev/null
}

java_path=
if [ -n "${JAVA_HOME:-}" ] && supports_java_21 "$JAVA_HOME/bin/java"; then
    java_path="$JAVA_HOME/bin/java"
elif [ -x /usr/libexec/java_home ] && mac_java_home=$(/usr/libexec/java_home -v 21 2>/dev/null) \
    && supports_java_21 "$mac_java_home/bin/java"; then
    java_path="$mac_java_home/bin/java"
elif path_java=$(command -v java) && supports_java_21 "$path_java"; then
    java_path="$path_java"
fi

if [ -z "$java_path" ]; then
    printf '%s\n' 'JDK 21 or newer is required. Install it or point JAVA_HOME to its installation directory.' >&2
    exit 1
fi

exec "$java_path" --source 21 DemoClient.java "$@"
