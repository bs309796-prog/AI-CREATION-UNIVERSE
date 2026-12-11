import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { websiteStudioPerformanceBudgetPlugin } from "./scripts/website-studio-performance-budget.js";

export default defineConfig({
  plugins: [react(), websiteStudioPerformanceBudgetPlugin()],
});
