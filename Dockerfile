FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

ENV PORT=3100
ENV HOST=0.0.0.0
EXPOSE 3100

CMD ["node", "server/index.js"]
