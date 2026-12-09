module.exports = {
  apps: [{
    name: "gf",
    script: "node ./.output/index",
    env: {
      PORT: "3221",
      HOST: "0.0.0.0"
    },
    autorestart: true
  }]
};