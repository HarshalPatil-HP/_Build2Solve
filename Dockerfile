FROM node:22-bookworm-slim AS ui
WORKDIR /app/Frontend
COPY Frontend/package*.json ./
RUN npm ci --include=dev
COPY Frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app/Backend
ENV NODE_ENV=production PORT=5000
COPY Backend/package*.json ./
RUN npm ci --omit=dev
COPY Backend/src/ ./src/
COPY Backend/assets/ ./assets/
COPY Backend/*.traineddata ./
COPY --from=ui /app/Frontend/dist/ /app/Frontend/dist/
COPY --from=ui /app/Frontend/src/shared/scanFieldLabels.json /app/Frontend/src/shared/
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
