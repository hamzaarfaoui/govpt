export const env = {
  appName: import.meta.env.VITE_APP_NAME || "GoVPT Manager",
  appUrl: import.meta.env.VITE_APP_URL || "https://manager.govpt.localhost",
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || "https://api.govpt.localhost",
} as const;