# Build context: repo root (Code/). Build: docker build -f backend/Dockerfile -t waste-backend .
# trixie (glibc 2.41 / GCC 14) is required: the prebuilt ONNX Runtime static lib needs glibc>=2.38 and libstdc++>=13 symbols (bookworm fails to link).
FROM rust:1-trixie AS build
WORKDIR /src
COPY backend/ ./backend/
WORKDIR /src/backend
RUN cargo build --release --locked
# ort may link ONNX Runtime statically or ship shared libs; collect any shared libs.
RUN mkdir -p /out/lib && cp target/release/waste_backend /out/ \
    && (find target/release -maxdepth 1 -name 'libonnxruntime*.so*' -exec cp -a {} /out/lib/ \; || true)

FROM debian:trixie-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl libstdc++6 \
    && rm -rf /var/lib/apt/lists/*
RUN useradd --system --create-home --uid 10001 app \
    && mkdir -p /app/model /app/data \
    && curl -fL -o /app/model/model.onnx https://github.com/Senzh1/AOL-DeepLearning/releases/download/model-mnv3-v1/model.onnx \
    && echo "379ea1cbcfee2b76cb5a66fb80a4547e18294ef1fce8680fce729487c1d6c4eb  /app/model/model.onnx" | sha256sum -c -
COPY ml/models/mnv3_v1/labels.json /app/model/labels.json
COPY --from=build /out/waste_backend /app/waste_backend
COPY --from=build /out/lib/ /usr/local/lib/
RUN ldconfig && chown -R app:app /app/data
ENV HOST=0.0.0.0 MODEL_DIR=/app/model DATA_DIR=/app/data TRUST_PROXY=true
USER app
WORKDIR /app
CMD ["/app/waste_backend"]
