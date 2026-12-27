import app from "./app.ts";

const port = 4000;

app.listen(port, () => {
  console.log(`Chamazon API running at http://localhost:${port}`);
});