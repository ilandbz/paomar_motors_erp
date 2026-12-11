FROM rust:1.100-alpine AS builder
RUN apk add --no-cache musl-dev pkgconfig gcc g++
WORKDIR /app
COPY Cargo.toml build.rs ./
COPY database ./database
COPY src ./src
RUN cargo build --release

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=builder /app/target/release/paomar-backend /app/paomar-backend
EXPOSE 8080
ENV SERVER_HOST=0.0.0.0
ENV SERVER_PORT=8080
ENTRYPOINT ["/app/paomar-backend"]
