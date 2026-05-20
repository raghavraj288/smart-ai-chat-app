FROM node:20-alpine

WORKDIR /usr/src/app

COPY package*.json ./

# Appending legacy-peer-deps forces npm to bypass conflicting optional peer configurations
RUN npm install --legacy-peer-deps

COPY . .

EXPOSE 5000

CMD ["npm", "run", "dev"]