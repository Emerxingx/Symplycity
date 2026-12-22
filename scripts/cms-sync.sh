#!/usr/bin/env bash
# CMS admin sync for .github/workflows/deploy-cms.yml (SC-CMS-PR-PREP-2332). One place for the FTP logic so a fixture can rehearse it.
#   backup  : save what is on the account now under .backups/<stamp>/ (first deploy: nothing to save, recorded as such)
#   upload  : copy dist-cms/ over the site; NEVER deletes
#   restore : validate a saved backup locally, then copy it over the site; NEVER deletes
# Needs FTP_HOST, FTP_USER and LFTP_PASSWORD in the environment (the password only ever in the environment). LFTP_BIN lets a test
# substitute a fake client. Excludes .well-known, cgi-bin and .ftpquota everywhere: they belong to the host, not to us.
set -euo pipefail
LFTP_BIN="${LFTP_BIN:-lftp}"
SAFE="set cmd:fail-exit true; set ftp:ssl-force true; set ftp:ssl-protect-data true; set ssl:verify-certificate true; set net:max-retries 3"
OPEN="open -u ${FTP_USER:?} --env-password ftp://${FTP_HOST:?}"
EXCL="--exclude-glob .well-known/ --exclude-glob cgi-bin/ --exclude-glob .ftpquota --exclude-glob .backups/"
: "${LFTP_PASSWORD:?the FTP password must be in the environment}"
export LFTP_PASSWORD

case "${1:-}" in
  backup)
    stamp="${2:?stamp like 20261221-231500-run123}"
    [[ "$stamp" =~ ^[0-9]{8}-[0-9]{6}-run[0-9]+$ ]] || { echo "bad stamp: $stamp" >&2; exit 1; }
    rm -rf cms-backup && mkdir -p "cms-backup/$stamp"
    # A failed read stops the job (fail-exit true): never upload without a backup we could read.
    $LFTP_BIN -c "$SAFE; $OPEN; mirror --parallel=2 --no-perms $EXCL ./ cms-backup/$stamp/"
    count="$(find "cms-backup/$stamp" -type f | wc -l | tr -d ' ')"
    ( cd "cms-backup/$stamp" && find . -type f ! -name MANIFEST.txt ! -name SHA256SUMS -print0 | sort -z | xargs -0 -r sha256sum > SHA256SUMS )
    printf 'files=%s\nstamp=%s\n' "$count" "$stamp" > "cms-backup/$stamp/MANIFEST.txt"
    printf 'Require all denied\n' > cms-backup/.htaccess
    $LFTP_BIN -c "$SAFE; $OPEN; mkdir -p .backups; mirror --reverse --parallel=2 --no-perms cms-backup/ .backups/"
    # Read the manifest back: the backup is only counted as saved when the server returns the same file.
    rm -rf cms-backup-check && mkdir cms-backup-check
    $LFTP_BIN -c "$SAFE; $OPEN; mirror --no-perms .backups/$stamp/ cms-backup-check/"
    cmp -s "cms-backup/$stamp/MANIFEST.txt" cms-backup-check/MANIFEST.txt || { echo "backup read-back failed" >&2; exit 1; }
    # The files themselves, not just the manifest: every saved file must come back byte for byte.
    [ "$count" = 0 ] || ( cd cms-backup-check && sha256sum -c --quiet SHA256SUMS ) || { echo "backup read-back: file contents differ" >&2; exit 1; }
    back="$(find cms-backup-check -type f ! -name MANIFEST.txt ! -name SHA256SUMS | wc -l | tr -d ' ')"
    [ "$back" = "$count" ] || { echo "backup read-back: $back file(s) returned, $count saved" >&2; exit 1; }
    echo "BACKUP_FILES=$count" >> "${GITHUB_ENV:-/dev/null}"
    echo "Backup saved as .backups/$stamp with $count file(s)$([ "$count" = 0 ] && echo ' (first deploy: the site folder was empty)')"
    ;;
  upload)
    for f in index.html config.yml .htaccess; do test -f "dist-cms/$f" || { echo "dist-cms/$f is missing" >&2; exit 1; }; done
    $LFTP_BIN -c "$SAFE; $OPEN; mirror --reverse --parallel=4 --no-perms dist-cms/ ./"
    ;;
  restore)
    name="${2:?backup name}"
    [[ "$name" =~ ^[0-9]{8}-[0-9]{6}-run[0-9]+$ ]] || { echo "bad backup name: $name" >&2; exit 1; }
    rm -rf restore-staging && mkdir restore-staging
    $LFTP_BIN -c "$SAFE; $OPEN; mirror --parallel=4 --no-perms .backups/$name/ restore-staging/"
    test -f restore-staging/MANIFEST.txt || { echo "no such backup: .backups/$name" >&2; exit 1; }
    want="$(sed -n 's/^files=//p' restore-staging/MANIFEST.txt)"
    have="$(find restore-staging -type f ! -name MANIFEST.txt ! -name SHA256SUMS | wc -l | tr -d ' ')"
    [ "$want" = "$have" ] || { echo "backup is incomplete: manifest says $want file(s), found $have" >&2; exit 1; }
    [ "$want" != 0 ] || { echo "nothing to restore: this backup was taken before any admin existed" >&2; exit 1; }
    for f in index.html config.yml .htaccess; do test -f "restore-staging/$f" || { echo "backup has no $f, refusing to restore" >&2; exit 1; }; done
    ( cd restore-staging && sha256sum -c --quiet SHA256SUMS ) || { echo "backup is corrupt: checksums differ" >&2; exit 1; }
    rm -f restore-staging/MANIFEST.txt restore-staging/SHA256SUMS
    $LFTP_BIN -c "$SAFE; $OPEN; mirror --reverse --parallel=4 --no-perms restore-staging/ ./"
    ;;
  *) echo "usage: cms-sync.sh backup <stamp> | upload | restore <name>" >&2; exit 2 ;;
esac
