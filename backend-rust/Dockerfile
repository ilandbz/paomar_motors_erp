FROM rust:1.84-alpine AS builder
RUN apk add --no-cache musl-dev pkgconfig
WORKDIR /app
COPY Cargo.toml ./
COPY migrations ./migrations
COPY src ./src
RUN cargo build --release

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /app/target/release/paomar-backend /paomar-backend
EXPOSE 8080
ENTRYPOINT ["/paomar-backend"]
