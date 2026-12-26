FROM node:22-alpine

RUN apk add --no-cache jq bash

WORKDIR /app

# Copy manifests first for layer caching
COPY package.json package-lock.json ./
COPY cad-app/package.json cad-app/package-lock.json ./cad-app/
COPY server/package.json server/package-lock.json ./server/

RUN npm ci && npm ci --prefix cad-app && npm ci --prefix server --omit=dev

# Copy full application source and build unified bundle
COPY . .
RUN npm run build:pages

COPY ha-addon/run.sh /run.sh
RUN chmod a+x /run.sh

EXPOSE 3000

CMD ["/run.sh"]
