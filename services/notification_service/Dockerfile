FROM node:22-alpine

# Set the working directory inside the container where following commands will run.
WORKDIR /app

# Copy package.json and package-lock.json to the working directory in the container
COPY package*.json ./

# Install dependencies using npm ci to ensure a clean install of dependencies based on package-lock.json
RUN npm ci --omit=dev

#Copies files from local project directory into the container's filesystem
COPY src ./src

# Expose the port that the application will run on (5004 in this case)
EXPOSE 5004

# Run the application using the specified command (node src/server.js)
CMD ["node", "src/server.js"]
