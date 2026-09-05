import express from "express";

const app = express();

const PORT = 3000;

app.get("/", (_req, res) => {
  res.json({
    mensaje: "API de Sentirse Bien funcionando",
  });
});

app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});