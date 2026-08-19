FROM rust:1.88-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y libsqlite3-dev libssl-dev sqlite3 pkg-config && rm -rf /var/lib/apt/lists/*

COPY . .

RUN cargo build --release

FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y ca-certificates curl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/target/release/server /app/server
RUN mkdir -p /app/db

ENV DATABASE_URL=sqlite:///app/db/webos.db
ENV RUST_LOG=info

CMD ["/app/server"]
