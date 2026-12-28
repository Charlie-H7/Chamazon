// import { Router } from "express";
// import { createSupabaseClient } from "./lib/supabase.js";
// import { product_list_schema, product_schema } from "./lib/validation/products.js";
import express from "express"
import productRouter from "./routes/products.ts"
import cartRouter from "./routes/cart.ts";


// Creates an app instance and ties routes to Routers who handle the respective routes
  // Ex. Routes within (handled by) `productRouter` are prefixed by "/products".
  // Just makes it easier than handling it all in this file (evidently so from the comments on the previous commit onto this branch)
const app = express();
app.use(express.json());
// Matches routes with their corresponding route groups router
app.use("/products", productRouter);
app.use("/cart", cartRouter);
// More tk (maybe but ill cross that bridge when i get there :v )
// export the app express object to have next js run the express app
export default app;