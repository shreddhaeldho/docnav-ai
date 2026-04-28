import express from "express";
import path from "path";
import axios from "axios";
import { createServer as createViteServer } from "vite";
import cors from "cors";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Route: Find nearby clinics/hospitals
  app.get("/api/nearby", async (req, res) => {
    const { lat, lng, location } = req.query;
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Google Maps API Key is not configured on the server." });
    }

    try {
      let url = "";
      if (lat && lng) {
        url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=5000&type=hospital|clinic&key=${apiKey}`;
      } else if (location) {
        url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=hospitals+in+${location}&key=${apiKey}`;
      } else {
        return res.status(400).json({ error: "Coordinates (lat, lng) or location name required." });
      }

      const response = await axios.get(url);
      res.json(response.data);
    } catch (error: any) {
      console.error("Maps API Error:", error.message);
      res.status(500).json({ error: "Failed to fetch nearby medical facilities." });
    }
  });

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DocNav AI Server running on http://localhost:${PORT}`);
  });
}

startServer();
