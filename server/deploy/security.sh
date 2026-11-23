#!/usr/bin/env bash
# Toolsaku: security headers, hide nginx version, block repo files. Safe to run again; restores the backup if nginx -t fails.
# Run on the VPS:  sudo bash <repo>/server/deploy/security.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE=/etc/nginx/sites-available/toolsaku
D=toolsak.online
cp "$SITE" "$SITE.bak-$(date +%s)"
install -m 644 "$REPO/server/deploy/nginx-security.conf" /etc/nginx/snippets/toolsaku-security.conf
if ! grep -q "snippets/toolsaku-security.conf" "$SITE"; then
  sed -i -E 's#^([[:space:]]*)include snippets/toolsaku-perf.conf;#&\n\1include snippets/toolsaku-security.conf;#' "$SITE"
fi
if ! grep -q "snippets/toolsaku-security.conf" "$SITE"; then echo "Could not find the perf include in $SITE. Nothing changed."; exit 1; fi
if nginx -t 2>/dev/null; then systemctl reload nginx; echo "nginx OK"; else
  echo "nginx test FAILED, restoring backup"; B="$(ls -t "$SITE".bak-* | head -1)"; cp "$B" "$SITE"; nginx -t && systemctl reload nginx; exit 1
fi
chmod 600 /etc/toolsaku/api.env 2>/dev/null || true
[ -f /var/lib/toolsaku/toolsaku.db ] && chmod 600 /var/lib/toolsaku/toolsaku.db* 2>/dev/null || true
echo "== check"
curl -sI "https://$D/" | grep -iE "^(HTTP|server|strict-transport|x-frame|x-content|referrer)" || true
echo "README: $(curl -s -o /dev/null -w '%{http_code}' https://$D/README.md) (want 404)"
echo "Studio:  $(curl -s -o /dev/null -w '%{http_code}' https://$D/studio/) (want 200)"
