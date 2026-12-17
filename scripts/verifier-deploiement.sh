#!/usr/bin/env bash
# Vérifie un déploiement KOLO CRM de bout en bout.
#   Vercel (tout-en-un) : bash scripts/verifier-deploiement.sh https://kolo-crm.vercel.app
#   Serveur séparé      : bash scripts/verifier-deploiement.sh https://crm.exemple.com https://api.exemple.com
set -uo pipefail
SITE="${1:?URL du site (ex. https://kolo-crm.vercel.app)}"; API="${2:-$SITE}"
ok=0; ko=0
check() { local label="$1"; shift; if "$@" >/dev/null 2>&1; then echo "✔ $label"; ok=$((ok+1)); else echo "✘ $label"; ko=$((ko+1)); fi; }
get() { curl -fsS --max-time 30 "$@"; }
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$1"; }
head_of() { curl -sI --max-time 30 "$@"; }

api_health()   { get "$API/health" | grep -q '"ok":true'; }
api_ready()    { get "$API/ready" | grep -q '"ok":true'; }
site_login()   { get "$SITE/login" | grep -qi 'kolo'; }
site_proxy()   { [ "$(code "$SITE/api/v1/auth/me")" = "401" ]; }
site_docs()    { get "$SITE/api/docs/json" | grep -q openapi; }
site_hsts()    { head_of "$SITE/login" | grep -qi 'strict-transport-security'; }
site_cache()   { local js; js=$(get "$SITE/login" | grep -o '/_next/static/[^"]*\.js' | head -1); [ -n "$js" ] && head_of "$SITE$js" | grep -qi 'max-age=31536000'; }
site_gzip()    { curl -s -o /dev/null -D - --max-time 30 -H 'accept-encoding: br, gzip' "$SITE/login" | grep -qiE 'content-encoding: (br|gzip)'; }

check "API en ligne ($API/health)" api_health
check "API prête : base de données joignable" api_ready
check "Interface en ligne ($SITE/login)" site_login
check "Le site relaie l'API (/api/v1/auth/me → 401)" site_proxy
check "Documentation OpenAPI accessible via le site" site_docs
check "HTTPS imposé (en-tête HSTS)" site_hsts
check "Fichiers versionnés en cache long" site_cache
check "Compression active" site_gzip
echo; echo "$ok contrôle(s) réussi(s), $ko échec(s)."; [ "$ko" -eq 0 ]
