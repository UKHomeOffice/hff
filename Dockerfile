# -----------------------------
# Stage 1: Builder
# -----------------------------
FROM quay.io/ukhomeofficedigital/hof-nodejs@sha256:2c1f4dee46e8bd13989aa55b30a8804ab495d3ca66d300aa7bf1e731d637b82a AS builder

USER root
WORKDIR /app

COPY . /app

RUN yarn install --frozen-lockfile --production && \
    yarn run postinstall

# -----------------------------
# Stage 2: Runtime
# -----------------------------
FROM quay.io/ukhomeofficedigital/hof-nodejs@sha256:2c1f4dee46e8bd13989aa55b30a8804ab495d3ca66d300aa7bf1e731d637b82a

USER root

RUN addgroup --system nodejs --gid 998 && \
    adduser --system nodejs --uid 999 --home /app/ && \
    chown -R 999:998 /app/

WORKDIR /app

COPY --from=builder --chown=999:998 /app/node_modules /app/node_modules
COPY --from=builder --chown=999:998 /app/. /app

USER 999

HEALTHCHECK --interval=5m --timeout=3s \
 CMD curl --fail http://localhost:8080 || exit 1

CMD ["sh", "/app/run.sh"]

EXPOSE 8080
