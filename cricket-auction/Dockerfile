# ============================================================================
#  Optional: run the whole app as one container (server + built web app).
#  Build:  docker build -t cricket-auction .
#  Run:    docker run -p 80:80 -v cricket-data:/app/server/data -v cricket-uploads:/app/server/uploads cricket-auction
#  (The two volumes keep your data + uploaded photos across restarts.)
# ============================================================================
FROM node:20-slim

WORKDIR /app

# Install dependencies first (better layer caching).
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm install

# Copy the source and build the front-end.
COPY . .
RUN npm run build -w client

ENV PORT=80
EXPOSE 80
CMD ["node", "server/src/index.js"]
