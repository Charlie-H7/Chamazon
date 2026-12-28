// import type { ZodAny } from "zod";
import { z } from "zod";
import { paginationSchema } from "./paginationHelper.ts";

// Composite and generic schemas
const pagination_product_list = paginationSchema(24,0);

const product_list_query_schema = z.object({
  p_query: z.string().optional(),
  p_category_id: z.string().optional(),
  p_limit: pagination_product_list.shape.limit,
  p_offset: pagination_product_list.shape.offset
});


export const product_schema = z.object({
  product_id: z.uuid()
});

// Fetching schema
export const get_product_list_schema = z.object({
  query: product_list_query_schema
});


// Cart Validation
  // Due to having a requestHandler managing multiple types of requests leaving default allows malformed constructed reqs that are valid -> 
  // put id: x, quantity: null, even though put quant. shoudnt be null (required query now but whatever tbh)
export const cart_schema = z.object({
  product_id: z.uuid(),
  quantity: z.number().int().min(0) // Get rid of a default value
})