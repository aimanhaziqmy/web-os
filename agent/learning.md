# Learning Log

*Note for AI Agent: Log any critical errors, build failures, or logic bugs encountered during development, followed by the verified solution. This acts as a knowledge base to prevent repeating mistakes.*

## Format
**Issue:** [Brief description of the error]
**Cause:** [Why it happened]
**Solution:** [How it was fixed]

---

**Issue:** SQLite database file not persisting across Docker container restarts.
**Cause:** The database was stored inside the ephemeral container file system instead of a mounted volume.
**Solution:** Updated `docker-compose.yml` to map `./db:/app/db` and pointed the Rust `DATABASE_URL` environment variable to the mounted path.

**Issue:** `wget` not found in healthcheck for backend container.
**Cause:** The server Docker image (`debian:bookworm-slim`) does not include `wget`.
**Solution:** Changed healthcheck to use `curl` and added `curl` to the image's apt packages.

**Issue:** `libsql1-dev` package not found in Debian bookworm.
**Cause:** The correct package name is `libsqlite3-dev`, not `libsql1-dev`.
**Solution:** Corrected the apt-get install command in `backend/Dockerfile`.

**Issue:** Rust compiler error: dependency `idna_adapter` requires Rust 1.86+, but image uses Rust 1.83.
**Cause:** Transitive dependencies pulled in by `url`/`idna` require newer Rust versions.
**Solution:** Updated the Dockerfile to use `rust:1.88-slim` which supports all transitive dependencies.

**Issue:** SQLite "code: 14 unable to open database file" – binary cannot create .db files in Docker.
**Cause:** `libsqlite3-sys` (v0.27+) passes `O_NOFOLLOW` without `O_CREAT` for non-URI paths in `sqlite3_open_v2`, preventing database file creation.
**Solution:** Use a URI-style URL with `mode=rwc` query parameter: `sqlite:///app/db/webos.db?mode=rwc`. This tells SQLite to open in read/write/create mode, bypassing the `O_NOFOLLOW` issue.

**Issue:** `try_get()` method not found on `SqliteRow`.
**Cause:** The `Row` trait is not in scope.
**Solution:** Added `use sqlx::Row;` and used `row.get()` instead of `row.try_get()` for cleaner code.

**Issue:** `axum::StatusCode` resolved as missing.
**Cause:** In Axum 0.7, `StatusCode` is re-exported from `axum::http::StatusCode`, not the root.
**Solution:** Changed import to `axum::http::StatusCode`.
