import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { createAuthenticatedSupabaseClient } from "../lib/supabase.js";
import { 
  get_product_list_schema,
  product_schema,
} from "../lib/validation/products.js";
import {
  post_product_reviews_schema,
  get_product_reviews_schema
} from "../lib/validation/reviews.js"

import type { 
  authenticatedResLocal
} from "../lib/types/resLocals.ts";
import { success } from "zod";


const productRouter = Router();

// Search params vs query params -> tldr (what I aim for is techncially query parameters)
// This is endpoint to return data for store front or other carousel data
productRouter.get("/product-search", requireAuth, async (req, res) => {

  // Validate the query params
  // const { category, p_query, p_limit } = req.query;
  const parsed_data = get_product_list_schema.safeParse({ query: req.query });
  const [ supabase, user_id ] = [ res.locals.supabase, res.locals.user_id ];
  if(!parsed_data.success){
    res.status(400).json({error: parsed_data.error.issues[0]?.message ?? "Invalid query parameters"});
    return;
  }
    // Make a request to the rpc based on the requested query data
    const { data, error: dbError } = await supabase.rpc("search_products", parsed_data.data.query);
    if(dbError) {
      res.status(500).json({ error: "Failed to retrieve Products"}); // dbError could have sens info, dont display
      return;
    }
    // Otherwise just send the data
    res.status(200).json({data: data});
    return
});

// Endpoint to fetch the resources used for json. (shouldn't require auth)
// Express matches routes in registration order. A request to /promotions will match /:product_id
productRouter.get("/promotions", requireAuth, async (req, res) =>{
  // 1. try to create a context client via the helper we imported (returns {supab, err})
  const { supabase, user_id } = res.locals;
  
  // 2. Iff there is no error verifying the claims in the jwt bearer -> we can then interact with the db
  // const { data, error: dbError} = supabase.from("promotions") -> oh right i have to make this shit before hand bc the sdk is like really ugly booger
  // const { data, error: dbError } = await supabase.from("promotions").select("*");
  const { data, error: dbError } = await supabase.from("storefront_banners").select("*"); // Had the wrong table before (no `promotions` table exists)
  if(dbError){
    res.status(500).json({ error: "There was a problem with fetching promotions"})
    return;
  }
  
  res.status(200).json({data: data});
  return;
});

// This one is specifically to be used when entering to search somthing. (but im not too sure there is something special I have to do when like using the query/ That part is a bit confusing when defining the route)
productRouter.get("/:product_id", requireAuth, async (req, res) => {
  // grab the query from req validate its a uuid (lol dont really know its )
  const parsed_data = product_schema.safeParse(req.params);
  const [ supabase, user_id ] = [ res.locals.supabase, res.locals.user_id ];
  if(!parsed_data.success) {
    res.status(400).json({ error: parsed_data.error.issues[0]?.message ?? "Invalid query parameters"});
    return;
  }
  const { data, error: dbError } = await supabase.from("product_data").select("*").eq("id", parsed_data.data["product_id"]).maybeSingle();
  if(dbError){
    res.status(500).json({error: "Failed to retrieve product"});
    return;
  }
  // Otherwise just send the data
  res.status(200).json({data: data});
  return;
})


// ----- Reviews ----- //
// POST METHODS
productRouter.post("/:product_id/review", requireAuth, async(req, res) => {
  // const data = req.body
  // Validate the input
  // const parsed_data = product_review_schema(req.body).safeParse()
  // const parsed_data = post_product_reviews_schema() ummm
  const parsed_data = post_product_reviews_schema.safeParse({ ...req.body, params: req.params }); // I'm unsure as to how this part works, like looks like a sep func param and not more arg
  // If the post req does not contain valid review and body
  if(!parsed_data.success){
    res.status(400).json({error: parsed_data.error.issues[0]?.message ?? "A problem has occured with your review submission, please try again!"});
    return;
  }

  // If no error has occured with the validation of the input
  const { supabase, user_id } = res.locals;
  const { product_id } = parsed_data.data.params;
  const { rating, review } = parsed_data.data;
  const review_record = { user_id: user_id, rating: rating, review: review, product_id: product_id}

  const { data, error: dbError } = await supabase.from("reviews").insert(review_record);
  if(dbError){
    res.status(500).json({error: "An error has occured while submiting your review."});
    return;
  }
  res.status(201).end();
});

productRouter.get("/:product_id/review", requireAuth, async(req, res) => {
  const parsed_data = get_product_reviews_schema.safeParse({
    params: req.params,
    query: req.query // query expects an object so fine to leave as is
  })
  // EXAMPLE: if i did pagination I would need a separate schema bc i cant add onto product_schema as i use that somewhere else. Unless theres like some method/ things i dont know about like optional query parameters and enforcing them or something?
  if(!parsed_data.success){
    res.status(400).json({ error: "Please use a valid product id." })
    return;
  }
  const data = { 
    product_id: parsed_data.data.params.product_id,
    ...parsed_data.data.query
  };
  const { supabase } = res.locals as authenticatedResLocal;
  const { data: dbResponse, error } = await supabase.rpc("fetch_product_reviews", data);
  if(error){
    res.status(500).json({ error: "An error has occured in fetching the data from the database"});
    return;
  }
  res.status(200).json({ data: dbResponse });
  return
});

export default productRouter;
