FROM rust:1.93-bookworm AS build
WORKDIR /app
COPY backend/ ./
RUN cargo build --release --locked --bin learn-programing-api

FROM debian:bookworm-slim
RUN install -d -o 10001 -g 10001 -m 0750 /var/lib/learn-programing
COPY --from=build /app/target/release/learn-programing-api /usr/local/bin/learn-programing-api
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/learn-programing-api"]
