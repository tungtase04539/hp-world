# hp-box:1 — hộp chạy tác tử Codex CLI với relay bên thứ ba (coi relay là THÙ ĐỊCH). Xem KNOWLEDGE.md §8d "Làn hộp".
# Base: node LTS Debian slim (ghim digest). Không mạng lúc chạy ngoài proxy hp-box-proxy (mạng hp-box-net --internal).
FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20
RUN apt-get update \
 && apt-get install -y --no-install-recommends git python3 ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# Cùng bản với Codex npm trên Windows (tools/ai/oa_codex.mjs).
RUN npm install -g @openai/codex@0.162.1 && npm cache clean --force && codex --version
RUN useradd -m -u 10001 -s /bin/bash agent && mkdir -p /work && chown agent:agent /work
COPY run.sh AGENTS.md suite.mjs /opt/box/
RUN sed -i "s/\r$//" /opt/box/run.sh && chmod 0555 /opt/box/run.sh && chmod 0444 /opt/box/AGENTS.md /opt/box/suite.mjs
USER agent
ENV HOME=/home/agent CODEX_HOME=/home/agent/.codex
WORKDIR /work
ENTRYPOINT ["/opt/box/run.sh"]
