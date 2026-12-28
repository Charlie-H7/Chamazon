## Getting Started

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the storefront environment. Guest sessions require anonymous sign-ins to be enabled in Supabase. The checked-in local Supabase configuration disables them by default.

Install the root dependencies and start the Next.js storefront:

```bash
npm install
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```


## Overview

Chamazon is an e-commerce web app built with a Next.js storefront, an Express API, and a Supabase database.

## Features

Users can:
1. Search up store products
2. Add products to carts for checkout
3. Checkout
4. Create wishlist saving products they are interested in
5. View others users wishlists if public

## Tech-stack

- TypeScript
- Supabase (Auth and PostgreSQL)
- Tailwind CSS
- Express.js
- Next.js
- React
- Zod

## Project-Structure

### Pages

**`/app/(app)`**
> Storefront pages share a header and footer. Renders storefront.

**`/app/(auth)`**
> Registration routes

### Authentication

**`/lib/actions/auth.ts`** and **`/lib/validation`**
> Server actions handle registration, password sign-in, and sign-out. Zod schemas validate form inputs.

**`/app/auth/callback/route.ts`**
> The registration email links to this route. It exchanges the verification code for a Supabase session and redirects to the storefront.

**`/lib/supabase`**
> `client.ts` and `server.ts` create browser and server clients. The session proxy checks claims, refreshes session cookies, and attempts anonymous sign-in for visitors without a session.

> - `/proxy.ts`: Breaks clients into separate groups and re-routes depending user state
>> - __Authenticated users__: These users are able to interface with all routes in the `(app)` routing group and can utilized all features within the web app.
>> - __Anonymous Users__: These Users are permitted to do most actions that __authenticated__ can however are not allowed to complete certain actions and routes noted by the `protectedRoutes` list in `proxy.ts`. For a better explanation on permitted operations by clients refer to [Database Design](#database-design)


## Database Design

Supabase changes are made via migrations within `/supabase/migrations`

### Relationships

```mermaid
erDiagram
    CATEGORIES |o--o{ CATEGORIES : parents
    CATEGORIES ||--o{ PRODUCT_CATEGORIES : groups
    PRODUCTS ||--o{ PRODUCT_CATEGORIES : belongs_to
    PRODUCTS ||--o| PRODUCT_DISCOUNTS : has

    USERS ||--|| CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains
    PRODUCTS ||--o{ CART_ITEMS : added_to

    USERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : purchased_as

    USERS ||--o{ REVIEWS : writes
    PRODUCTS ||--o{ REVIEWS : receives

    USERS ||--o{ WISHLIST : creates
    WISHLIST ||--o{ WISHLIST_ITEMS : contains
    PRODUCTS ||--o{ WISHLIST_ITEMS : saved_in
```

### Tables

| Table | Description |
|---|---|
| `users` | User profiles linked to Supabase Auth |
| `products` | Store catalog, base prices, and optional image paths |
| `categories` | Store categories with an optional parent category |
| `product_categories` | Assignments linking products to categories |
| `product_discounts` | One optional sale price per product, with a start and end time |
| `storefront_banners` | Scheduled banners with a title, image, destination, and display order |
| `carts` | One cart per user |
| `cart_items` | Products and quantities within a cart |
| `orders` | Customer orders and checkout status |
| `order_items` | Purchased products with price snapshots |
| `reviews` | Product ratings and reviews |
| `wishlist` | User-created public/private wishlists |
| `wishlist_items` | Products saved to wishlists |


### Catalog Queries

**`search_products`**
> Searches active products by case-insensitive name match and exact category ID. Results include regular and current prices, average rating, and review count. The SQL function supports newest-first and highest-rated sorting. The Express search route uses the newest-first default.

**`product_data`**
> The product detail view combines active products with their categories, average rating, review count, and current discount. Its `effective_price` uses the active sale price when present and falls back to the catalog price.

### Database Design Decisions

**Authentication and Authorization**

- Supabase Auth supports anonymous and permanently registered accounts.
- Row Level Security (RLS) restricts access to user-owned resources.
- Anonymous shoppers can manage carts and initiate guest checkout.
- Permanent accounts can create wishlists or submit reviews.
- Public wishlists can be viewed by anyone, while private wishlists are accessible only to their owners.

**Cart and Checkout**

- Each user has one cart, identified by their user ID.
- Cart modifications are handled through PostgreSQL functions to coordinate concurrent operations.
- Checkout uses a transactional PostgreSQL function to validate products, create orders, snapshot the lower of the catalog price and any active sale price, and clear the cart.
- Checkout requests use idempotency keys to prevent duplicate order creation when requests are retried.

**Data Integrity**

- Foreign keys enforce relationships between users, products, orders, and wishlists.
- Composite primary keys prevent duplicate products within carts, orders, and wishlists.
- Purchased product names and prices are preserved in `order_items`, ensuring historical order records remain consistent when catalog data changes.

## API Documentation

**`/api/src/app.ts`**
> Express parses JSON bodies and mounts the product and cart routers. The API package has its own dependencies but currently has no start script, listener, or exported app entry point. The root development command starts the storefront only.

**`/api/src/middleware/requireAuth.ts`**
> Every route below expects `Authorization: Bearer <Supabase access token>`, including product reads. The middleware verifies the session and passes a user-scoped Supabase client and user ID to the handler. Missing or invalid credentials return `401`.

### Products and Reviews

| Method | Path | Request and result |
|---|---|---|
| GET | `/products/product-search` | Optional `p_query` (product name), `p_category_id` (UUID), `p_limit` (default 24), and `p_offset` (default 0). Returns search results in `data`. |
| GET | `/products/promotions` | Reads the `storefront_banners` relation. Fetches information to construct promtion cards on the storefront. |
| GET | `/products/:product_id` | Looks up a UUID in `product_data`. A successful query with no matching active product returns `200` with `{"data": null}`. |
| GET | `/products/:product_id/review` | Accepts `sort` (`rating_desc` by default, or `newest`), `limit` (default 10), and `offset` (default 0). |
| POST | `/products/:product_id/review` | Send a JSON body such as `{"rating": 5, "review": "Fits perfectly."}`. The database accepts ratings from 1–5 and one review per shopper per product. The handler accepts 1–2,000 characters of review text and returns an empty `201` on success. |

Both list handlers accept integer limits from 1–100 and offsets starting at 0.


### Cart

| Method | Path | Request and result |
|---|---|---|
| GET | `/cart` | Requests the caller’s cart items with quantities and nested product details (ID, name, image path, and effective price). The handler currently returns `200` even if the nested query fails, so `data` can be null. |
| POST or PUT | `/cart/:product_id` | Send the desired total as a JSON body, e.g. `{"quantity": 2}`. Quantity must be a nonnegative integer. Zero removes the item and a missing quantity returns `400`. |
| DELETE | `/cart/:product_id` | Removes the item by passing zero to `set_cart_item`. No body is required. |

All three cart mutations take a product UUID and return an empty `200` after a successful update.


## TODO
- Ensure what the data structure returned by `verifyCredentials` returns in `/app/api/lib/supabase`.
    - If contains a claim stating `is_anonymous` can pass that as a `res.local` to middleware to protect endpoints that require a registered user and not just an anonymous session (anoymous sessions are authenticated under supabase). Ex. *POST product/reviews* 
- Revisit old rls policies to validate wether or not they align with what newer code and Postgre functions aim to achieve to understand what data should be accessible. 
    - *`reviews` policies, and what user info is readable by other users*