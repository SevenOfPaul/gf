module.exports = {
  apps: [{
    name: "myapp",
    script: "./.output/index",
    env: {
      PORT: "3221",
      HOST: "0.0.0.0"
    },
    autorestart: true
  }]
};