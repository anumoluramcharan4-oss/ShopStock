module.exports = ({ config }) => {
  const demo = process.env.EXPO_PUBLIC_MODE === "demo";
  return {
    ...config,
    name: demo ? "Shop Stock Demo" : "Shop Stock",
    platforms: ["android", "web"],
    android: {
      ...config.android,
      package: "in.brave.shopstock" + (demo ? ".demo" : ""),
      allowBackup: false,
    },
  };
};
